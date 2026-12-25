import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AppText, Card, DateField, EmptyState, FormMessage, GradientHeader, HeaderIconButton, PrimaryButton, SaveBar, Screen, SelectField, TextButton, TextField } from '@/components';
import { friendlyError, hasErrors } from '@/features/auth/logic';
import { loadClient } from '@/features/clients/api';
import { ClientField } from '@/features/clients/components/ClientField';
import { dateKey } from '@/features/items/logic';
import { PeopleField } from '@/features/organisation/components/PeopleField';
import type { Member, Organisation } from '@/features/organisation/model';
import { LEFT_TEAM } from '@/features/organisation/former';
import { useMembers } from '@/features/organisation/useMembers';
import { leads } from '@/features/sales/visibility';
import { currencySymbol } from '@/lib/money';
import { afterRollback, useLiveDraft } from '@/lib/changes';
import { currentPage, goBack, whenOnPage } from '@/lib/navigation';
import { useNow } from '@/lib/useNow';
import { useNotice } from '@/store/notice';
import { useSession } from '@/store/session';
import { makeStyles, spacing, useColors } from '@/theme';

import { createDeal, editDeal } from '../api';
import {
  canChangeDeal,
  DEAL_LIMITS,
  dealToDraft,
  draftToDeal,
  isClosed,
  newDeal,
  STAGES,
  stageLabels,
  validateDeal,
  type Deal,
  type DealDraft,
  type DealErrors,
} from '../logic';
import { useDeal } from '../useDeals';

const BACK = { pathname: '/sales', params: { section: 'deals' } } as const;
const LINKED = [
  ['stage', 'closedOn'],
  ['clientId', 'clientName'],
] as const;
const STAGE_OPTIONS = STAGES.map((s) => ({ value: s, label: stageLabels[s] }));

export function DealFormScreen() {
  const colors = useColors();
  const { id, client: clientId } = useLocalSearchParams<{ id?: string; client?: string }>();
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);
  const { deal, error } = useDeal(org?.id ?? null, id ?? null);
  const [today] = useState(() => dateKey(Date.now(), org?.timeZone ?? 'Asia/Kuala_Lumpur'));
  const [first, setFirst] = useState<Pick<DealDraft, 'clientId' | 'clientName'> | null | undefined>(clientId && !id ? undefined : null);
  const orgId = org?.id;

  useEffect(() => {
    if (!orgId || !clientId || id) return undefined;
    let current = true;
    loadClient(orgId, clientId).then(
      (found) => current && setFirst(found ? { clientId: found.id, clientName: found.name } : null),
      () => current && setFirst(null),
    );
    return () => {
      current = false;
    };
  }, [orgId, clientId, id]);

  if (!org || !uid || !member) return null;

  const loading = !error && (id ? deal === undefined : first === undefined);
  const allowed = !loading && (!id || (deal != null && canChangeDeal(deal, uid, member.permission)));

  return (
    <Screen
      header={
        <GradientHeader
          title={id ? 'Edit deal' : 'New deal'}
          subtitle={org.salesVisibility === 'team' ? 'Everyone in your team can see it.' : 'You, Leaders and the Owner can see it.'}
          left={<HeaderIconButton icon="close" label="Cancel" onPress={() => goBack(BACK)} />}
        />
      }
    >
      {loading ? <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading" /> : null}
      {allowed ? <DealForm org={org} uid={uid} member={member} deal={deal ?? null} today={today} first={first ?? null} /> : null}
      {!allowed && !loading ? (
        <Card>
          <EmptyState icon="trending-up" title={deal === null && !error ? 'This deal was deleted' : 'You cannot change this deal'} message="Only the PIC, a Leader or the Owner can edit it." />
        </Card>
      ) : null}
    </Screen>
  );
}

type Saved = { deal: Deal; timeZone: string };
type FormProps = { org: Organisation; uid: string; member: Member; deal: Deal | null; today: string; first: Pick<DealDraft, 'clientId' | 'clientName'> | null };

function DealForm({ org, uid, member, deal, today, first }: FormProps) {
  const styles = useStyles();
  const { members } = useMembers(org.id);
  const [saving, setSaving] = useState(false);
  const live = useMemo(() => (deal ? { deal, timeZone: org.timeZone } : null), [deal, org.timeZone]);
  const [draft, setDraft] = useLiveDraft<Saved, DealDraft>(
    live,
    () => (deal ? dealToDraft(deal, today, org.timeZone) : { ...newDeal(uid, today), ...first }),
    (saved) => dealToDraft(saved.deal, today, saved.timeZone),
    LINKED,
    saving,
  );
  const [errors, setErrors] = useState<DealErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const dayNow = dateKey(useNow(), org.timeZone);
  const ownPic = deal?.ownerUid ?? uid;
  if (!leads(member.permission) && !saving && draft.ownerUid !== ownPic) {
    setDraft((d) => ({ ...d, ownerUid: ownPic }));
    setProblem('Only Leaders can choose another PIC, so you are the PIC now.');
  }

  const set = (patch: Partial<DealDraft>) => {
    setProblem(null);
    setDraft((d) => ({ ...d, ...patch }));
    setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) }));
  };

  const save = async () => {
    const savedOn = dateKey(Date.now(), org.timeZone);
    const found = validateDeal(draft, savedOn);
    if (members && draft.ownerUid !== deal?.ownerUid && !members.some((m) => m.uid === draft.ownerUid)) found.ownerUid = LEFT_TEAM;
    setErrors(found);
    if (hasErrors(found)) {
      setProblem('Please fix the highlighted fields.');
      return;
    }
    const page = currentPage();
    setSaving(true);
    setProblem(null);
    const fields = draftToDeal(draft, savedOn, org.timeZone, deal);
    try {
      if (deal) {
        await editDeal(org.id, deal, uid, fields);
        useNotice.getState().show('Deal updated');
        whenOnPage(page, () => goBack({ pathname: '/deal/[id]', params: { id: deal.id } }));
      } else {
        const id = await createDeal(org.id, uid, fields);
        useNotice.getState().show('Deal added');
        whenOnPage(page, () => router.replace({ pathname: '/deal/[id]', params: { id } }));
      }
    } catch (e) {
      await afterRollback();
      setProblem(friendlyError(e));
      setSaving(false);
    }
  };

  return (
    <Card style={styles.card}>
      <TextField label="Deal name" value={draft.name} onChangeText={(name) => set({ name })} error={errors.name} maxLength={DEAL_LIMITS.name} placeholder="e.g. 20 office chairs" />
      <TextField
        label={`Value (${currencySymbol(org.currency)})`}
        value={draft.value}
        onChangeText={(value) => set({ value })}
        error={errors.value}
        maxLength={16}
        keyboardType="decimal-pad"
        placeholder="e.g. 12500"
      />
      <ClientField
        listOnly
        orgId={org.id}
        uid={uid}
        value={{ clientId: draft.clientId, clientName: draft.clientName, clientPhone: '' }}
        onChange={({ clientId, clientName }) => set({ clientId, clientName })}
      />
      <SelectField label="Stage" value={draft.stage} options={STAGE_OPTIONS} onChange={(stage) => set(!isClosed(draft.stage) && draft.closedOn === today ? { stage, closedOn: dayNow } : { stage })} />
      {isClosed(draft.stage) ? (
        <DateField label={`${stageLabels[draft.stage]} on`} value={draft.closedOn} today={dayNow} onChange={(closedOn) => set({ closedOn })} error={errors.closedOn} />
      ) : (
        <View>
          <DateField label="Expected close date" value={draft.expectedOn} today={dayNow} onChange={(expectedOn) => set({ expectedOn })} />
          {draft.expectedOn ? <TextButton label="Remove date" onPress={() => set({ expectedOn: '' })} /> : null}
        </View>
      )}
      {leads(member.permission) ? (
        <PeopleField
          single
          label="PIC (person in charge)"
          members={members}
          value={draft.ownerUid ? [draft.ownerUid] : []}
          onChange={(v) => set({ ownerUid: v[0] ?? '' })}
          myUid={uid}
          error={errors.ownerUid}
          helper="The amount counts in this person’s revenue when the deal is won."
        />
      ) : (
        <View>
          <AppText variant="label">PIC (person in charge)</AppText>
          <AppText variant="body">You</AppText>
        </View>
      )}
      <TextField label="Notes" value={draft.notes} onChangeText={(notes) => set({ notes })} maxLength={DEAL_LIMITS.notes} multiline />
      <SaveBar saving={saving}>
        <FormMessage message={problem} />
        <PrimaryButton label={deal ? 'Save changes' : 'Add deal'} icon="check" onPress={() => void save()} loading={saving} />
      </SaveBar>
    </Card>
  );
}

const useStyles = makeStyles(() => ({ card: { gap: spacing.lg } }));
