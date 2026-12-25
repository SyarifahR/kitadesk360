import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { Card, EmptyState, FormMessage, GradientHeader, HeaderIconButton, MonthBar, Screen } from '@/components';
import type { Member, Organisation } from '@/features/organisation/model';
import { useMembers } from '@/features/organisation/useMembers';
import { leads, seesAllSales } from '@/features/sales/visibility';
import { isMonth, monthOf } from '@/lib/month';
import { goBack } from '@/lib/navigation';
import { useNow } from '@/lib/useNow';
import { useSession } from '@/store/session';
import { spacing, useColors } from '@/theme';

import { KpiCard } from '../components/KpiCard';
import { TargetActions } from '../components/TargetActions';
import { latestTargetMonth } from '../logic';
import { useKpis } from '../useKpis';

const BACK = { pathname: '/sales', params: { section: 'kpis' } } as const;

export function KpiPersonScreen() {
  const { uid: person, month } = useLocalSearchParams<{ uid: string; month?: string }>();
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);
  const { byUid } = useMembers(org?.id ?? null);
  if (!org || !member || !uid) return null;
  const allowed = person === uid || seesAllSales(org, member.permission);
  const name = byUid.get(person)?.fullName ?? 'Team member';

  return (
    <Screen
      header={
        <GradientHeader
          title={person === uid ? 'My KPIs' : name}
          subtitle="Targets and progress"
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack(BACK)} />}
        />
      }
    >
      {allowed ? (
        <PersonKpis org={org} uid={uid} member={member} person={person} name={name} startMonth={isMonth(month) ? month : null} inTeam={byUid.has(person)} />
      ) : (
        <Card>
          <EmptyState icon="lock-outline" title="You cannot see these KPIs" message="The Owner chose that only the person and Leaders see sales numbers." />
        </Card>
      )}
    </Screen>
  );
}

type Props = { org: Organisation; uid: string; member: Member; person: string; name: string; startMonth: string | null; inTeam: boolean };

function PersonKpis({ org, uid, member, person, name, startMonth, inTeam }: Props) {
  const colors = useColors();
  const now = useNow();
  const [picked, setPicked] = useState(startMonth);
  const month = picked ?? monthOf(now, org.timeZone);
  const kpis = useKpis({ org, uid, member, month, now });
  const found = kpis.personOf(person);

  return (
    <>
      <Card style={{ padding: spacing.xs }}>
        <MonthBar month={month} latest={latestTargetMonth(kpis.thisMonth)} onChange={setPicked} />
      </Card>
      {kpis.error ? <FormMessage message="Could not load the KPIs. Check your connection." /> : null}
      {!found && !kpis.error ? <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading KPIs" /> : null}
      {found ? (
        <KpiCard title="All targets" kpis={found} currency={org.currency}>
          <TargetActions
            uid={person}
            month={month}
            saved={found.saved}
            mine={person === uid}
            leads={leads(member.permission)}
            name={name}
            editable={inTeam && month >= kpis.thisMonth}
          />
        </KpiCard>
      ) : null}
    </>
  );
}
