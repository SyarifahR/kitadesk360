import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Avatar, Card, MonthBar, ProgressBar } from '@/components';
import type { Member } from '@/features/organisation/model';
import { formatMoney } from '@/lib/money';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { former } from '@/features/organisation/former';
import { commissionOn, conversion, resultOf, resultsByPerson, sumValue, type Deal } from '../logic';

type Props = {
  month: string;
  thisMonth: string;
  onMonth: (month: string) => void;
  open: Deal[];
  closed: Deal[] | null;
  uid: string;
  byUid: Map<string, Member>;
  currency: string;
  rate: number;
  seesAll: boolean;
  seesCommission: boolean;
};

export function RevenueCard({ month, thisMonth, onMonth, open, closed, uid, byUid, currency, rate, seesAll, seesCommission }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [showPeople, setShowPeople] = useState(false);
  const all = resultOf(closed ?? []);
  const people = resultsByPerson(closed ?? []);
  const mine = resultOf((closed ?? []).filter((d) => d.ownerUid === uid));
  const percent = conversion(all);
  const best = Math.max(1, ...people.map((p) => p.won));
  const rateText = `${rate}%`;

  return (
    <Card style={styles.card}>
      <MonthBar month={month} latest={thisMonth} onChange={onMonth} />
      <View style={styles.figures}>
        <Figure label={seesAll ? 'Team revenue won' : 'Revenue you won'} value={closed ? formatMoney(all.won, currency) : '…'} />
        <Figure label="In progress now" value={formatMoney(sumValue(open), currency)} />
      </View>
      <AppText variant="caption" color={colors.textSecondary}>
        {[`${all.wonCount} won`, `${all.lostCount} lost`, percent == null ? null : `${percent}% conversion`, `${open.length} in progress`].filter(Boolean).join(' · ')}
      </AppText>
      {rate > 0 && closed ? (
        <View style={styles.commission} accessible accessibilityLabel={`Your commission estimate, ${formatMoney(commissionOn(mine.won, rate), currency)}, ${rateText} of what you won`}>
          <MaterialIcons name="payments" size={20} color={colors.primary} aria-hidden />
          <View style={styles.flex}>
            <AppText variant="label">Your commission: {formatMoney(commissionOn(mine.won, rate), currency)}</AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              Estimate: {rateText} of the {formatMoney(mine.won, currency)} you won
            </AppText>
          </View>
        </View>
      ) : null}
      {seesAll && people.length > 0 ? (
        <>
          <Pressable
            onPress={() => setShowPeople((s) => !s)}
            accessibilityRole="button"
            aria-expanded={showPeople}
            style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
          >
            <AppText variant="label" color={colors.primary}>
              Revenue by person
            </AppText>
            <MaterialIcons name={showPeople ? 'expand-less' : 'expand-more'} size={24} color={colors.primary} aria-hidden />
          </Pressable>
          {showPeople
            ? people.map((p) => {
                const member = byUid.get(p.uid);
                const name = member?.fullName ?? former(byUid, 'Former team member');
                return (
                  <View key={p.uid} style={styles.person}>
                    <Avatar name={name} photo={member?.photo} size={32} />
                    <View style={styles.flex}>
                      <View style={styles.personTop}>
                        <AppText variant="label" numberOfLines={1} style={styles.flex}>
                          {p.uid === uid ? `${name} (you)` : name}
                        </AppText>
                        <AppText variant="label">{formatMoney(p.won, currency)}</AppText>
                      </View>
                      <ProgressBar value={p.won / best} label={`${name}: ${formatMoney(p.won, currency)}`} />
                      <AppText variant="caption" color={colors.textSecondary}>
                        {p.wonCount} won{seesCommission && rate > 0 ? ` · commission ${formatMoney(commissionOn(p.won, rate), currency)}` : ''}
                      </AppText>
                    </View>
                  </View>
                );
              })
            : null}
        </>
      ) : null}
      {seesAll ? null : (
        <AppText variant="caption" color={colors.textSecondary}>
          You see your own numbers only. This is set by the Owner.
        </AppText>
      )}
    </Card>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="caption" color={colors.textSecondary}>
        {label}
      </AppText>
      <AppText variant="h2">{value}</AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { gap: spacing.sm, padding: spacing.md },
  flex: { flex: 1 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.sm },
  figure: { flexGrow: 1, flexBasis: 'auto', minWidth: 130 },
  commission: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.control,
    backgroundColor: colors.surfaceMuted,
  },
  toggle: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.control,
  },
  pressed: { backgroundColor: colors.primaryLight },
  person: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  personTop: { flexDirection: 'row', gap: spacing.sm },
}));
