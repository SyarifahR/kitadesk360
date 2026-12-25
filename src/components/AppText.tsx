import { StyleSheet, Text, type TextProps } from 'react-native';

import { maxFontScale, type TypographyVariant, typography, useColors } from '@/theme';

export type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
};

export function AppText({
  variant = 'body',
  color,
  align,
  style,
  maxFontSizeMultiplier = maxFontScale,
  ...rest
}: AppTextProps) {
  const colors = useColors();
  return (
    <Text
      {...rest}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[styles.shrinkable, typography[variant], { color: color ?? colors.textPrimary }, align ? { textAlign: align } : null, style]}
    />
  );
}

const styles = StyleSheet.create({
  shrinkable: { minWidth: 0 },
});
