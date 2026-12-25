import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Avatar, Card } from '@/components';
import type { Member } from '@/features/organisation/model';
import { formatMoney } from '@/lib/money';
import { monthLabel } from '@/lib/month';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { former } from '@/features/organisation/former';
import { claimsByPerson, totalsOf, type Claim } from '../logic';
import { ClaimRow } from './ClaimRow';
import { ClaimTotals } from './ClaimTotals';

type Props = { claims: Claim[]; month: string; currency: string; uid: string; byUid: Map<string, Member> };

export function TeamClaimsCard({ claims, month, currency, uid, byUid }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState<string | null>(null);
  const people = claimsByPerson(claims);
  return (
    <Card style={styles.card}>
      <AppText variant="h3" accessibilityRole="header">
        Team claims
      </AppText>
      <ClaimTotals totals={totalsOf(claims)} currency={currency} />
      {people.length === 0 ? (
        <AppText variant="bodySmall" color={colors.textSecondary}>
          Nobody has claimed anything for {monthLabel(month)}.
        </AppText>
      ) : null}
      {people.map((p) => {
        const member = byUid.get(p.uid);
        const name = member?.fullName ?? former(byUid, 'Former team member');
        const expanded = open === p.uid;
        const detail = [`Approved ${formatMoney(p.totals.approved, currency)}`, p.totals.submitted ? `waiting ${formatMoney(p.totals.submitted, currency)}` : null]
          .filter(Boolean)
          .join(' · ');
        return (
          <View key={p.uid}>
            <Pressable
              onPress={() => setOpen(expanded ? null : p.uid)}
              accessibilityRole="button"
              accessibilityLabel={`${name}, ${detail}, ${p.claims.length} ${p.claims.length === 1 ? 'claim' : 'claims'}`}
              aria-expanded={expanded}
              style={({ pressed }) => [styles.person, pressed && styles.pressed]}
            >
              <Avatar name={name} photo={member?.photo} size={32} />
              <View style={styles.flex}>
                <AppText variant="label" numberOfLines={1}>
                  {p.uid === uid ? `${name} (you)` : name}
                </AppText>
                <AppText variant="caption" color={colors.textSecondary}>
                  {detail}
                </AppText>
              </View>
              <MaterialIcons name={expanded ? 'expand-less' : 'expand-more'} size={24} color={colors.textSecondary} aria-hidden />
            </Pressable>
            {expanded ? (
              <View style={styles.list}>
                {p.claims.map((c) => (
                  <ClaimRow key={c.id} claim={c} currency={currency} />
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { gap: spacing.sm, padding: spacing.md },
  person: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.control },
  pressed: { backgroundColor: colors.primaryLight },
  flex: { flex: 1 },
  list: { paddingLeft: spacing.md },
}));
