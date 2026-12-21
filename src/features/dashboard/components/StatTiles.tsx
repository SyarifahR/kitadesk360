import { Pressable, View } from 'react-native';

import { AppText } from '@/components';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

export type Stat = { key: string; label: string; value: number; alert?: boolean; onPress: () => void };

export function StatTiles({ stats, loading }: { stats: Stat[]; loading: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {stats.map((s) => (
        <Pressable
          key={s.key}
          onPress={s.onPress}
          accessibilityRole="button"
          accessibilityLabel={loading ? `${s.label}, loading` : `${s.label}: ${s.value}`}
          accessibilityHint="Opens the list"
          style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
        >
          <AppText variant="h2" color={s.alert && s.value > 0 && !loading ? colors.errorText : colors.textPrimary} maxFontSizeMultiplier={1.3}>
            {loading ? '–' : s.value}
          </AppText>
          <AppText variant="caption" color={colors.textSecondary} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {s.label}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  tile: {
    flex: 1,
    minHeight: layout.minTouchTarget + spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    boxShadow: `0 4px 16px ${colors.shadow}`,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
}));
