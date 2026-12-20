import { Text, type TextProps } from 'react-native';

import { colors, maxFontScale, typography, type TypographyVariant } from '@/theme';

export type AppTextProps = TextProps & {
  variant?: TypographyVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
};

export function AppText({
  variant = 'body',
  color = colors.textPrimary,
  align,
  style,
  maxFontSizeMultiplier = maxFontScale,
  ...rest
}: AppTextProps) {
  return (
    <Text
      {...rest}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[typography[variant], { color }, align ? { textAlign: align } : null, style]}
    />
  );
}
