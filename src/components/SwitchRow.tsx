import { Pressable, View } from 'react-native';

import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';

type Props = {
  title: string;
  subtitle?: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
};

export function SwitchRow({ title, subtitle, value, disabled, onChange }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      aria-checked={value}
      aria-disabled={!!disabled}
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <View style={styles.text}>
        <AppText variant="label">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" color={colors.textSecondary}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.track, value && styles.trackOn]} aria-hidden>
        <View style={[styles.thumb, value && styles.thumbOn]} />
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget + spacing.sm,
    borderRadius: radius.control,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  disabled: {
    opacity: 0.5,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  track: {
    width: 48,
    height: 28,
    padding: 3,
    borderRadius: 14,
    backgroundColor: colors.textSecondary,
  },
  trackOn: {
    backgroundColor: colors.primary,
  },
  thumb: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.surface,
  },
  thumbOn: {
    alignSelf: 'flex-end',
  },
}));
