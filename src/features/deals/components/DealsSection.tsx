import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AppText, Card, DropdownPill, EmptyState, FormMessage, LimitNote } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { dateKey } from '@/features/items/logic';
import type { Member, Organisation } from '@/features/organisation/model';
import { useMembers } from '@/features/organisation/useMembers';
import { leads, seesAllSales } from '@/features/sales/visibility';
import { useNow } from '@/lib/useNow';
import { useNotice } from '@/store/notice';
import { makeStyles, spacing, useColors } from '@/theme';

import { former } from '@/features/organisation/former';
import { moveDeal } from '../api';
import { dealDate } from '../format';
import { canChangeDeal, isClosed, OPEN_DEAL_LIMIT, stageLabels, type Deal, type Stage } from '../logic';
import { useDeals } from '../useDeals';
import { DealBoard } from './DealBoard';
import { RevenueCard } from './RevenueCard';

type Whose = 'all' | 'mine';
const WHOSE = [
  { value: 'all', label: 'Everyone' },
  { value: 'mine', label: 'My deals' },
] as const;

export function DealsSection({ org, uid, member }: { org: Organisation; uid: string; member: Member }) {
  const colors = useColors();
  const styles = useStyles();
  const now = useNow();
  const today = dateKey(now, org.timeZone);
  const thisMonth = today.slice(0, 7);
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? thisMonth;
  const [whose, setWhose] = useState<Whose>('all');
  const [problem, setProblem] = useState<string | null>(null);
  const seesAll = seesAllSales(org, member.permission);
  const { byUid } = useMembers(org.id);
  const { open, closed, error } = useDeals({ orgId: org.id, ownerUid: seesAll ? null : uid, month, thisMonth, timeZone: org.timeZone });

  if (error) return <FormMessage message="Could not load the deals. Check your connection." />;
  if (!open) return <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading deals" />;

  const everything = [...open, ...(closed ?? [])];
  const shown = seesAll && whose === 'mine' ? everything.filter((d) => d.ownerUid === uid) : everything;

  const move = async (deal: Deal, stage: Stage) => {
    setProblem(null);
    const undo = () => {
      moveDeal(org.id, deal.id, uid, deal.stage, deal.closedAt).catch((e: unknown) => setProblem(friendlyError(e)));
    };
    try {
      await moveDeal(org.id, deal.id, uid, stage, isClosed(stage) ? 'now' : null);
      useNotice.getState().show(`Moved to ${stageLabels[stage]}`, undo);
    } catch (e) {
      setProblem(friendlyError(e));
    }
  };

  return (
    <>
      <RevenueCard
        month={month}
        thisMonth={thisMonth}
        onMonth={(m) => setPicked(m === thisMonth ? null : m)}
        open={open}
        closed={closed}
        uid={uid}
        byUid={byUid}
        currency={org.currency}
        rate={org.commissionRate}
        seesAll={seesAll}
        seesCommission={leads(member.permission)}
      />
      {open.length >= OPEN_DEAL_LIMIT ? <LimitNote limit={OPEN_DEAL_LIMIT} what="deals in progress" /> : null}
      <FormMessage message={problem} />
      {everything.length === 0 && closed ? (
        <Card>
          <EmptyState
            icon="trending-up"
            title="No deals yet"
            message="Add a deal, then drag it from stage to stage until you win it."
            actionLabel="New deal"
            onAction={() => router.push('/deal-form')}
          />
        </Card>
      ) : (
        <>
          <View style={styles.head}>
            <AppText variant="caption" color={colors.textSecondary} style={styles.hint}>
              Hold a deal and drag it to another stage.
            </AppText>
            {seesAll ? <DropdownPill label="Whose deals" icon="person-outline" value={whose} options={WHOSE} active={whose === 'mine'} onChange={setWhose} /> : null}
          </View>
          <DealBoard
            deals={shown}
            currency={org.currency}
            today={today}
            nameOf={(u) => (u === uid ? 'You' : (byUid.get(u)?.fullName ?? former(byUid, 'Former member')))}
            canMove={(d) => canChangeDeal(d, uid, member.permission)}
            dateText={(d) => dealDate(d, org.timeZone)}
            onOpen={(d) => router.push({ pathname: '/deal/[id]', params: { id: d.id } })}
            onMove={(d, stage) => void move(d, stage)}
          />
        </>
      )}
    </>
  );
}

const useStyles = makeStyles(() => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hint: { flex: 1 },
}));
