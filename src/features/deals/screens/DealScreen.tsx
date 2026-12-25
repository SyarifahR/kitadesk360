import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AppText, Card, EmptyState, FormMessage, GradientHeader, HeaderIconButton, LONG_TITLE, LinkText, RoundAction, Screen, SelectField, TextButton } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { dateKey } from '@/features/items/logic';
import type { Member, Organisation } from '@/features/organisation/model';
import { useMembers } from '@/features/organisation/useMembers';
import { leads, seesAllSales } from '@/features/sales/visibility';
import { formatMoney } from '@/lib/money';
import { goBack } from '@/lib/navigation';
import { useNow } from '@/lib/useNow';
import { useNotice } from '@/store/notice';
import { useSession } from '@/store/session';
import { makeStyles, spacing, useColors } from '@/theme';

import { former } from '@/features/organisation/former';
import { deleteDeal, moveDeal } from '../api';
import { dealDate } from '../format';
import { canChangeDeal, commissionOn, isClosed, isLate, STAGES, stageLabels, type Deal, type Stage } from '../logic';
import { useDeal } from '../useDeals';

const BACK = { pathname: '/sales', params: { section: 'deals' } } as const;
const STAGE_OPTIONS = STAGES.map((s) => ({ value: s, label: stageLabels[s] }));

export function DealScreen() {
  const colors = useColors();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);
  const { deal: found, error: failed } = useDeal(org?.id ?? null, id ?? null);

  if (!org || !uid || !member) return null;
  const hidden = found != null && found.ownerUid !== uid && !seesAllSales(org, member.permission);
  const deal = hidden ? undefined : found;
  const error = failed || hidden;

  return (
    <Screen
      header={
        <GradientHeader
          title={deal?.name ?? 'Deal'}
          subtitle={deal ? formatMoney(deal.value, org.currency) : undefined}
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack(BACK)} />}
        />
      }
    >
      {error ? <FormMessage message="You cannot open this deal, or the connection was lost." /> : null}
      {deal === undefined && !error ? <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading deal" /> : null}
      {deal === null && !error ? (
        <Card>
          <EmptyState icon="trending-up" title="This deal was deleted" />
        </Card>
      ) : null}
      {deal ? <DealDetails deal={deal} org={org} uid={uid} member={member} /> : null}
    </Screen>
  );
}

function DealDetails({ deal, org, uid, member }: { deal: Deal; org: Organisation; uid: string; member: Member }) {
  const colors = useColors();
  const styles = useStyles();
  const { byUid } = useMembers(org.id);
  const today = dateKey(useNow(), org.timeZone);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const allowed = canChangeDeal(deal, uid, member.permission);
  const owner = deal.ownerUid === uid ? 'You' : (byUid.get(deal.ownerUid)?.fullName ?? former(byUid, 'Former team member'));
  const late = isLate(deal, today);
  const showCommission = deal.stage === 'won' && org.commissionRate > 0 && (deal.ownerUid === uid || leads(member.permission));

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (e) {
      setProblem(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const changeStage = (stage: Stage) => {
    if (stage === deal.stage) return;
    void run(() => moveDeal(org.id, deal.id, uid, stage, isClosed(stage) ? 'now' : null));
  };

  const remove = () =>
    run(async () => {
      await deleteDeal(org.id, deal.id);
      useNotice.getState().show('Deal deleted');
      goBack(BACK);
    });

  return (
    <Card style={styles.card}>
      {deal.name.length > LONG_TITLE ? <AppText variant="label">{deal.name}</AppText> : null}
      <SelectField label="Stage" value={deal.stage} options={STAGE_OPTIONS} onChange={changeStage} disabled={!allowed || busy} />
      <Line label="Date" value={dealDate(deal, org.timeZone) ?? 'No expected date'} warning={late ? 'This date has passed.' : undefined} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Line label="Client" value={deal.clientName ?? 'No client chosen'} />
        </View>
        {deal.clientId ? (
          <RoundAction icon="open-in-new" label="Open client" onPress={() => router.push({ pathname: '/client/[id]', params: { id: deal.clientId ?? '' } })} />
        ) : null}
      </View>
      <Line label="PIC (person in charge)" value={owner} />
      {showCommission ? (
        <Line label={`Commission estimate (${org.commissionRate}%)`} value={formatMoney(commissionOn(deal.value, org.commissionRate), org.currency)} />
      ) : null}
      {deal.notes ? (
        <View>
          <AppText variant="caption" color={colors.textSecondary}>
            Notes
          </AppText>
          <LinkText variant="body" text={deal.notes} onLinkError={() => setProblem('Could not open that link.')} />
        </View>
      ) : null}
      <FormMessage message={problem} />
      {asking ? (
        <View>
          <AppText variant="bodySmall">Delete this deal? Its amount also leaves the team’s numbers. This cannot be undone.</AppText>
          <View style={styles.actions}>
            <TextButton label="Yes, delete" icon="delete-outline" onPress={() => void remove()} disabled={busy} />
            <TextButton label="Keep it" onPress={() => setAsking(false)} disabled={busy} />
          </View>
        </View>
      ) : allowed ? (
        <View style={styles.actions}>
          <TextButton label="Edit" icon="edit" onPress={() => router.push({ pathname: '/deal-form', params: { id: deal.id } })} />
          <TextButton label="Delete" icon="delete-outline" onPress={() => setAsking(true)} />
        </View>
      ) : (
        <AppText variant="caption" color={colors.textSecondary}>
          Only the PIC, a Leader or the Owner can change this deal.
        </AppText>
      )}
    </Card>
  );
}

function Line({ label, value, warning }: { label: string; value: string; warning?: string }) {
  const colors = useColors();
  return (
    <View>
      <AppText variant="caption" color={colors.textSecondary}>
        {label}
      </AppText>
      <AppText variant="label">{value}</AppText>
      {warning ? (
        <AppText variant="caption" color={colors.errorText}>
          {warning}
        </AppText>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  card: { gap: spacing.md },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -spacing.md },
}));
