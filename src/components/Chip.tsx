import { Pressable, StyleSheet, View } from 'react-native';

import { layout, radius, spacing, useColors, type ThemeColors } from '@/theme';

import { AppText } from './AppText';
import { selectedState } from './selectedState';

export type ChipTone = 'primary' | 'neutral' | 'success' | 'warning' | 'error' | 'appointment' | 'meeting' | 'task';

export function chipTone(colors: ThemeColors, tone: ChipTone): { text: string; bg: string } {
  const tones: Record<ChipTone, { text: string; bg: string }> = {
  primary: { text: colors.primary, bg: colors.primaryLight },
  neutral: { text: colors.textSecondary, bg: colors.surfaceMuted },
  success: { text: colors.successText, bg: colors.successTint },
  warning: { text: colors.warningText, bg: colors.warningTint },
  error: { text: colors.errorText, bg: colors.errorTint },
  appointment: { text: colors.appointment, bg: colors.appointmentTint },
  meeting: { text: colors.meeting, bg: colors.meetingTint },
  task: { text: colors.task, bg: colors.taskTint },
  };
  return tones[tone];
}

type Props = {
  label: string;
  tone?: ChipTone;
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
};

export function Chip({ label, tone = 'primary', selected, onPress, accessibilityLabel }: Props) {
  const colors = useColors();
  const t = selected ? { text: colors.textOnPrimary, bg: colors.primary } : chipTone(colors, tone);
  const body = (
    <View style={[styles.chip, { backgroundColor: t.bg }]}>
      <AppText variant="label" color={t.text} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );

  if (!onPress) return body;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      {...selectedState(!!selected)}
      style={styles.touch}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    alignSelf: 'flex-start',
  },
  touch: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
  },
});
