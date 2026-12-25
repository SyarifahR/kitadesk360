import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { AppText, Card, FormMessage, MonthBar } from '@/components';
import { closedIn } from '@/features/deals/logic';
import type { Member, Organisation } from '@/features/organisation/model';
import { useMembers } from '@/features/organisation/useMembers';
import { leads } from '@/features/sales/visibility';
import { monthOf } from '@/lib/month';
import { useNow } from '@/lib/useNow';
import { spacing, useColors } from '@/theme';

import { latestTargetMonth } from '../logic';
import { useKpis } from '../useKpis';
import { KpiCard } from './KpiCard';
import { TargetActions } from './TargetActions';
import { TeamCard } from './TeamCard';

export function KpiSection({ org, uid, member }: { org: Organisation; uid: string; member: Member }) {
  const colors = useColors();
  const now = useNow();
  const [picked, setPicked] = useState<string | null>(null);
  const { members } = useMembers(org.id);
  const month = picked ?? monthOf(now, org.timeZone);
  const kpis = useKpis({ org, uid, member, month, now });
  const me = kpis.personOf(uid);
  const leader = leads(member.permission);
  const won = closedIn(kpis.data?.closed ?? [], month, org.timeZone).filter((d) => d.stage === 'won');

  return (
    <>
      <Card style={{ padding: spacing.xs }}>
        <MonthBar month={month} latest={latestTargetMonth(kpis.thisMonth)} onChange={(m) => setPicked(m === kpis.thisMonth ? null : m)} />
      </Card>
      {kpis.error ? <FormMessage message="Could not load the KPIs. Check your connection." /> : null}
      {!kpis.ready && !kpis.error ? <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading KPIs" /> : null}
      {me ? (
        <KpiCard title="My KPIs" kpis={me} currency={org.currency}>
          <TargetActions uid={uid} month={month} saved={me.saved} mine leads={leader} name={member.fullName} editable={month >= kpis.thisMonth} />
        </KpiCard>
      ) : null}
      {me && kpis.seesAll && members ? (
        <TeamCard members={members} uid={uid} month={month} won={won} currency={org.currency} leaderboard={org.leaderboard} leads={leader} personOf={kpis.personOf} />
      ) : null}
      {me ? (
        <AppText variant="caption" color={colors.textSecondary}>
          Counted by the app from deals, and from finished items everyone in the team can see, for the person in charge (PIC) and by the item’s date.
        </AppText>
      ) : null}
    </>
  );
}
