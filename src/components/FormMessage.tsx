import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { StyleSheet, View } from 'react-native';

import { radius, spacing, useColors, type ThemeColors } from '@/theme';

import { AppText } from './AppText';

type Props = {
  message: string | null;
  tone?: 'error' | 'success' | 'info';
};

function tones(colors: ThemeColors) {
  return {
  error: { bg: colors.errorTint, text: colors.errorText, icon: 'error-outline' as const },
  success: { bg: colors.successTint, text: colors.successText, icon: 'check-circle-outline' as const },
  info: { bg: colors.primaryLight, text: colors.primary, icon: 'info-outline' as const },
  };
}

export function FormMessage({ message, tone = 'error' }: Props) {
  const colors = useColors();
  if (!message) return null;
  const t = tones(colors)[tone];
  return (
    <View
      style={[styles.box, { backgroundColor: t.bg }]}
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
    >
      <MaterialIcons name={t.icon} size={20} color={t.text} aria-hidden />
      <AppText variant="bodySmall" color={t.text} style={styles.text}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.control,
    alignItems: 'flex-start',
  },
  text: {
    flex: 1,
  },
});
