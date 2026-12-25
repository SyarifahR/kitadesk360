import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { AppText, Card, EmptyState, FormMessage, GradientHeader, HeaderIconButton, PrimaryButton, SaveBar, Screen, SecondaryButton, TextField } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { useMembers } from '@/features/organisation/useMembers';
import type { Organisation } from '@/features/organisation/model';
import { leads } from '@/features/sales/visibility';
import { useLiveDraft } from '@/lib/changes';
import { currencySymbol } from '@/lib/money';
import { isMonth, monthLabel, monthOf, shiftMonth } from '@/lib/month';
import { currentPage, goBack, whenOnPage } from '@/lib/navigation';
import { useNotice } from '@/store/notice';
import { useSession } from '@/store/session';
import { makeStyles, spacing, useColors } from '@/theme';

import { listenToTargets, setProposal, setTargets } from '../api';
import { latestTargetMonth, MEASURES, measureHints, measureLabels, readTargets, targetsToDraft, type Measure, type TargetErrors, type Targets } from '../logic';

const BACK = { pathname: '/sales', params: { section: 'kpis' } } as const;

type Loaded = { key: string; saved: Targets | null | undefined; error: boolean };

function useSaved(orgId: string | null, uid: string, month: string) {
  const key = `${orgId}:${uid}:${month}`;
  const [state, setState] = useState<Loaded>({ key: '', saved: undefined, error: false });
  useEffect(() => {
    if (!orgId) return undefined;
    return listenToTargets(
      orgId,
      month,
      uid,
      (list) => setState({ key, saved: list[0] ?? null, error: false }),
      () => setState({ key, saved: undefined, error: true }),
    );
  }, [orgId, uid, month, key]);
  return state.key === key ? state : { saved: undefined, error: false };
}

export function KpiFormScreen() {
  const colors = useColors();
  const params = useLocalSearchParams<{ uid?: string; month?: string }>();
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);
  const { byUid } = useMembers(org?.id ?? null);
  const [thisMonth] = useState(() => monthOf(Date.now(), org?.timeZone ?? 'Asia/Kuala_Lumpur'));
  const person = params.uid ?? uid ?? '';
  const month = isMonth(params.month) ? params.month : thisMonth;
  const leader = leads(member?.permission ?? null);
  const allowed = (leader || person === uid) && month >= thisMonth && month <= latestTargetMonth(thisMonth);
  const orgId = allowed && person ? (org?.id ?? null) : null;
  const now = useSaved(orgId, person, month);
  const before = useSaved(orgId, person, shiftMonth(month, -1));

  if (!org || !uid) return null;
  const mine = person === uid;
  const name = byUid.get(person)?.fullName ?? 'Team member';
  const error = now.error || before.error;
  const ready = now.saved !== undefined && before.saved !== undefined;

  return (
    <Screen
      header={
        <GradientHeader
          title={leader ? 'Set targets' : 'Propose targets'}
          subtitle={`${mine ? 'You' : name} · ${monthLabel(month)}`}
          left={<HeaderIconButton icon="close" label="Cancel" onPress={() => goBack(BACK)} />}
        />
      }
    >
      {!allowed ? (
        <Card>
          <EmptyState icon="flag" title="You cannot change these targets" message="Leaders and the Owner set targets for this month and the next." />
        </Card>
      ) : error ? (
        <FormMessage message="Could not load the targets. Check your connection." />
      ) : !ready ? (
        <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading" />
      ) : (
        <TargetForm
          key={`${person}:${month}`}
          org={org}
          by={uid}
          person={person}
          name={name}
          mine={mine}
          leader={leader}
          month={month}
          saved={now.saved ?? null}
          before={before.saved ?? null}
        />
      )}
    </Screen>
  );
}

function savedDraft(saved: Targets | null) {
  return targetsToDraft(saved?.proposal ?? saved?.targets ?? null);
}

type FormProps = {
  org: Organisation;
  by: string;
  person: string;
  name: string;
  mine: boolean;
  leader: boolean;
  month: string;
  saved: Targets | null;
  before: Targets | null;
};

function TargetForm({ org, by, person, name, mine, leader, month, saved, before }: FormProps) {
  const colors = useColors();
  const styles = useStyles();
  const proposal = saved?.proposal ?? null;
  const last = before?.targets ?? null;
  const [errors, setErrors] = useState<TargetErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null);
  const live = useMemo(() => ({ saved }), [saved]);
  const [draft, setDraft] = useLiveDraft(live, () => savedDraft(saved), (source) => savedDraft(source.saved), [], busy !== null);
  const where = { orgId: org.id, uid: person, month, exists: saved != null, by };

  const set = (measure: Measure, value: string) => {
    setProblem(null);
    setDraft((d) => ({ ...d, [measure]: value }));
    setErrors((e) => ({ ...e, [measure]: undefined }));
  };

  const run = async (kind: 'save' | 'remove', work: () => Promise<void>, done: string) => {
    const page = currentPage();
    setBusy(kind);
    setProblem(null);
    try {
      await work();
      useNotice.getState().show(done);
      whenOnPage(page, () => goBack(BACK));
    } catch (e) {
      setProblem(friendlyError(e));
      setBusy(null);
    }
  };

  const save = () => {
    const { numbers, errors: found, empty } = readTargets(draft);
    setErrors(found);
    if (!numbers) return setProblem('Please fix the highlighted fields.');
    if (empty) return setProblem('Fill in at least one target.');
    return void run('save', () => (leader ? setTargets(where, numbers) : setProposal(where, numbers)), leader ? 'Targets saved' : 'Proposal sent');
  };

  const removeProposal = () => void run('remove', () => setProposal(where, null), leader ? 'Proposal turned down' : 'Proposal withdrawn');

  const intro = !leader
    ? 'A Leader or the Owner has to agree before these count.'
    : proposal
      ? `${mine ? 'You' : name} proposed these. Change anything you like, then save to agree.`
      : null;

  return (
    <Card style={styles.card}>
      {intro ? <AppText variant="bodySmall">{intro}</AppText> : null}
      {last && !proposal ? (
        <SecondaryButton
          compact
          label={`Copy ${monthLabel(shiftMonth(month, -1))}`}
          icon="content-copy"
          onPress={() => {
            setProblem(null);
            setErrors({});
            setDraft(targetsToDraft(last));
          }}
        />
      ) : null}
      {MEASURES.map((measure) => (
        <TextField
          key={measure}
          label={measure === 'revenue' ? `${measureLabels.revenue} (${currencySymbol(org.currency)})` : measureLabels[measure]}
          value={draft[measure]}
          onChangeText={(value) => set(measure, value)}
          error={errors[measure]}
          helper={measureHints[measure]}
          keyboardType={measure === 'revenue' ? 'decimal-pad' : 'number-pad'}
          maxLength={measure === 'revenue' ? 16 : 6}
          placeholder={measure === 'revenue' ? 'e.g. 20000' : 'e.g. 8'}
        />
      ))}
      <AppText variant="caption" color={colors.textSecondary}>
        Leave a box empty if there is no target for it. The conversion rate is worked out for you.
      </AppText>
      {proposal ? (
        <SecondaryButton label={leader ? 'Turn down the proposal' : 'Withdraw my proposal'} onPress={removeProposal} loading={busy === 'remove'} disabled={busy === 'save'} />
      ) : null}
      <SaveBar saving={busy !== null}>
        <FormMessage message={problem} />
        <PrimaryButton label={leader ? 'Save targets' : 'Send proposal'} icon="check" onPress={save} loading={busy === 'save'} disabled={busy === 'remove'} />
      </SaveBar>
    </Card>
  );
}

const useStyles = makeStyles(() => ({ card: { gap: spacing.lg } }));
