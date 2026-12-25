import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { AppText, Card, FormMessage, MonthBar, SecondaryButton } from '@/components';
import type { Member, Organisation } from '@/features/organisation/model';
import { useMembers } from '@/features/organisation/useMembers';
import { leads } from '@/features/sales/visibility';
import { monthLabel, monthOf } from '@/lib/month';
import { useNow } from '@/lib/useNow';
import { spacing, useColors } from '@/theme';

import { former } from '@/features/organisation/former';
import { inMonth, newestFirst, totalsOf } from '../logic';
import { useMonthClaims, useMyClaims, useWaitingClaims } from '../useClaims';
import { ClaimRow } from './ClaimRow';
import { ClaimTotals } from './ClaimTotals';
import { TeamClaimsCard } from './TeamClaimsCard';

const card = { gap: spacing.sm, padding: spacing.md } as const;

export function ClaimsSection({ org, uid, member }: { org: Organisation; uid: string; member: Member }) {
  const colors = useColors();
  const thisMonth = monthOf(useNow(), org.timeZone);
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? thisMonth;
  const leader = leads(member.permission);
  const { byUid } = useMembers(org.id);
  const mine = useMyClaims(org.id, uid);
  const team = useMonthClaims(org.id, month, leader);
  const waiting = useWaitingClaims();
  const own = mine.claims ? newestFirst(inMonth(mine.claims, month)) : null;

  return (
    <>
      {mine.error || team.error ? <FormMessage message="Could not load the claims. Check your connection." /> : null}
      {waiting.length > 0 ? (
        <Card style={card}>
          <AppText variant="h3" accessibilityRole="header">
            Waiting for your approval ({waiting.length})
          </AppText>
          {waiting.map((c) => {
            const person = byUid.get(c.uid);
            const name = person?.fullName ?? former(byUid, 'Former team member');
            return <ClaimRow key={c.id} claim={c} currency={org.currency} person={{ name: c.uid === uid ? `${name} (you)` : name, photo: person?.photo }} />;
          })}
        </Card>
      ) : null}
      <Card style={{ padding: spacing.xs }}>
        <MonthBar month={month} latest={thisMonth} onChange={(m) => setPicked(m === thisMonth ? null : m)} />
      </Card>
      <Card style={card}>
        <AppText variant="h3" accessibilityRole="header">
          My claims
        </AppText>
        {own ? (
          <>
            <ClaimTotals totals={totalsOf(own)} currency={org.currency} />
            {own.map((c) => (
              <ClaimRow key={c.id} claim={c} currency={org.currency} />
            ))}
            {own.length === 0 ? (
              <AppText variant="bodySmall" color={colors.textSecondary}>
                You have no claims for {monthLabel(month)}.
              </AppText>
            ) : null}
          </>
        ) : mine.error ? null : (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Loading claims" />
        )}
        <SecondaryButton label="New claim" icon="add" onPress={() => router.push('/claim-form')} />
      </Card>
      {leader && team.claims ? <TeamClaimsCard claims={inMonth(team.claims, month)} month={month} currency={org.currency} uid={uid} byUid={byUid} /> : null}
      <AppText variant="caption" color={colors.textSecondary}>
        {leader ? 'Only the person, Leaders and the Owner can see a claim.' : 'Only you, Leaders and the Owner can see your claims.'} Claims count in the month on the receipt.
      </AppText>
    </>
  );
}
