import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from '@/components';
import { isFeatureEnabled } from '@/config/features';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

export function AskBar() {
  const colors = useColors();
  const styles = useStyles();
  if (!isFeatureEnabled('ask')) return null;
  return (
    <Pressable
      onPress={() => router.push('/ask')}
      accessibilityRole="button"
      accessibilityLabel="Ask about the team"
      accessibilityHint="Opens quick questions about work, KPIs and deals"
      style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
    >
      <MaterialIcons name="contact-support" size={20} color={colors.primary} aria-hidden />
      <AppText variant="bodySmall" color={colors.textSecondary} numberOfLines={1} style={styles.text}>
        Ask about the team
      </AppText>
      <MaterialIcons name="chevron-right" size={22} color={colors.textSecondary} aria-hidden />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: { backgroundColor: colors.primaryLight },
  text: { flex: 1 },
}));
