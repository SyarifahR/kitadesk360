import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { layout, radius, spacing, useColors, type ThemeColors } from '@/theme';

import { AppText } from './AppText';

export type IconName = ComponentProps<typeof MaterialIcons>['name'];

type Variant = 'primary' | 'secondary' | 'text';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  compact?: boolean;
};

function variantColors(colors: ThemeColors): Record<Variant, { bg: string; bgPressed: string; text: string; border?: string }> {
  return {
  primary: { bg: colors.primary, bgPressed: colors.primaryPressed, text: colors.textOnPrimary },
  secondary: { bg: colors.surface, bgPressed: colors.primaryLight, text: colors.primary, border: colors.primary },
  text: { bg: 'transparent', bgPressed: colors.primaryLight, text: colors.primary },
  };
}

function BaseButton({
  variant,
  label,
  onPress,
  icon,
  disabled = false,
  loading = false,
  accessibilityLabel = label,
  accessibilityHint,
  style,
  testID,
  compact = false,
}: ButtonProps & { variant: Variant }) {
  const colors = useColors();
  const v = variantColors(colors)[variant];
  const inactive = disabled || loading;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      aria-disabled={inactive}
      aria-busy={loading}
      style={({ pressed }) => [
        styles.base,
        variant === 'text' ? styles.text : styles.filled,
        compact && variant !== 'text' ? styles.compact : null,
        { backgroundColor: pressed ? v.bgPressed : v.bg },
        v.border ? { borderColor: v.border, borderWidth: 1.5 } : null,
        inactive ? styles.inactive : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.text} />
      ) : (
        <View style={styles.content}>
          {icon ? <MaterialIcons name={icon} size={20} color={v.text} /> : null}
          <AppText variant="button" color={v.text} numberOfLines={1}>
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

export function PrimaryButton(props: ButtonProps) {
  return <BaseButton variant="primary" {...props} />;
}

export function SecondaryButton(props: ButtonProps) {
  return <BaseButton variant="secondary" {...props} />;
}

export function TextButton(props: ButtonProps) {
  return <BaseButton variant="text" {...props} />;
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.minTouchTarget,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: {
    minHeight: layout.controlHeight,
    paddingHorizontal: spacing.xl,
    alignSelf: 'stretch',
  },
  compact: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
  },
  text: {
    paddingHorizontal: spacing.md,
    alignSelf: 'flex-start',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  inactive: {
    opacity: 0.5,
  },
});
