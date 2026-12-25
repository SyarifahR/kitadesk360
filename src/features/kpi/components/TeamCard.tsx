import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Avatar, Card, Chip, ProgressBar } from '@/components';
import { sumValue, type Deal } from '@/features/deals/logic';
import type { Member } from '@/features/organisation/model';
import { formatMoney } from '@/lib/money';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { lineText, percentOf, rankPeople, statusLabels } from '../logic';
import { ringColor, statusTones } from '../tone';
import type { PersonKpis } from '../useKpis';

type Props = {
  members: Member[];
  uid: string;
  month: string;
  won: Deal[];
  currency: string;
  leaderboard: boolean;
  leads: boolean;
  personOf: (uid: string) => PersonKpis | null;
};

export function TeamCard({ members, uid, month, won, currency, leaderboard, leads, personOf }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const people = members.flatMap((member) => {
    const kpis = personOf(member.uid);
    return kpis ? [{ member, name: member.fullName, revenue: kpis.progress.revenue, overall: kpis.overall, saved: kpis.saved }] : [];
  });
  const listed = leaderboard ? rankPeople(people) : people.map((p) => ({ ...p, place: null }));
  const total = sumValue(won);
  const target = people.reduce((sum, p) => sum + (p.saved?.targets?.revenue ?? 0), 0);
  const waiting = people.filter((p) => p.saved?.proposal).length;
  const teamText = lineText({ measure: 'revenue', value: total, target }, currency);

  return (
    <Card style={styles.card}>
      <AppText variant="h3" accessibilityRole="header">
        {leaderboard ? 'Leaderboard' : 'Team'}
      </AppText>
      <View style={styles.revenue}>
        <View style={styles.line}>
          <AppText variant="label" style={styles.flex}>
            Team revenue
          </AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            {teamText}
          </AppText>
        </View>
        {target > 0 ? <ProgressBar value={total / target} label={`Team revenue: ${teamText}`} color={total >= target ? colors.success : undefined} /> : null}
      </View>
      {leads && waiting > 0 ? (
        <AppText variant="bodySmall" color={colors.warningText}>
          {waiting === 1 ? '1 person proposed targets.' : `${waiting} people proposed targets.`} Open their name to review.
        </AppText>
      ) : null}
      {listed.map(({ member, overall, revenue, saved, place }) => {
        const name = member.uid === uid ? `${member.fullName} (you)` : member.fullName;
        const percent = overall.part == null ? null : percentOf(overall.part);
        const proposed = leads && saved?.proposal != null;
        const facts = [formatMoney(revenue, currency), percent == null ? null : `${percent}% of targets`].filter(Boolean).join(' · ');
        return (
          <Pressable
            key={member.uid}
            onPress={() => router.push({ pathname: '/kpi/[uid]', params: { uid: member.uid, month } })}
            accessibilityRole="button"
            accessibilityLabel={[place ? `Number ${place}` : null, name, facts, statusLabels[overall.status], proposed ? 'Proposed targets' : null].filter(Boolean).join(', ')}
            style={({ pressed }) => [styles.person, pressed && styles.pressed]}
          >
            {leaderboard ? (
              <AppText variant="label" color={place === 1 ? colors.primary : colors.textSecondary} style={styles.place}>
                {place ?? '–'}
              </AppText>
            ) : null}
            <Avatar name={member.fullName} photo={member.photo} size={36} />
            <View style={styles.flex}>
              <View style={styles.line}>
                <AppText variant="label" numberOfLines={1} style={styles.flex}>
                  {name}
                </AppText>
                <Chip label={proposed ? 'Proposed' : statusLabels[overall.status]} tone={proposed ? 'warning' : statusTones[overall.status]} />
              </View>
              <AppText variant="caption" color={colors.textSecondary}>
                {facts}
              </AppText>
              {overall.part == null ? null : <ProgressBar value={overall.part} label={`${name}: ${percent}% of targets`} color={ringColor(overall.status, colors)} />}
            </View>
            <MaterialIcons name="chevron-right" size={22} color={colors.textSecondary} aria-hidden />
          </Pressable>
        );
      })}
      {leaderboard ? (
        <AppText variant="caption" color={colors.textSecondary}>
          Ranked by how much of their own targets each person reached, then by revenue.
        </AppText>
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { gap: spacing.sm, padding: spacing.md },
  flex: { flex: 1, gap: 2 },
  revenue: { gap: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: layout.minTouchTarget, paddingVertical: spacing.xs, borderRadius: radius.control },
  pressed: { backgroundColor: colors.primaryLight },
  place: { width: 20, textAlign: 'center' },
}));
