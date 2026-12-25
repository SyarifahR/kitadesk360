import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Avatar, Chip, IconCircle } from '@/components';
import { shortDate } from '@/features/deals/format';
import { formatMoney } from '@/lib/money';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { categoryIcons, categoryLabels, statusLabels, statusTones, type Claim } from '../logic';

type Props = { claim: Claim; currency: string; person?: { name: string; photo?: string | null } };

export function ClaimRow({ claim, currency, person }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const kind = categoryLabels[claim.category];
  const amount = formatMoney(claim.amount, currency);
  const title = person?.name ?? kind;
  const detail = [person ? kind : null, shortDate(claim.day), claim.clientName].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/claim/[id]', params: { id: claim.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${amount}, ${detail}, ${statusLabels[claim.status]}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {person ? <Avatar name={person.name} photo={person.photo} size={40} /> : <IconCircle icon={categoryIcons[claim.category]} size={20} />}
      <View style={styles.flex}>
        <AppText variant="label" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="caption" numberOfLines={1} color={colors.textSecondary}>
          {detail}
        </AppText>
      </View>
      <View style={styles.end}>
        <AppText variant="label">{amount}</AppText>
        {person ? null : <Chip label={statusLabels[claim.status]} tone={statusTones[claim.status]} />}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.control },
  pressed: { backgroundColor: colors.primaryLight },
  flex: { flex: 1 },
  end: { alignItems: 'flex-end', gap: 2 },
}));
