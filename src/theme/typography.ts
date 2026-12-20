import type { TextStyle } from 'react-native';

export const fontFamily = {
  regular: 'Barlow_400Regular',
  medium: 'Barlow_500Medium',
  semiBold: 'Barlow_600SemiBold',
  bold: 'Barlow_700Bold',
} as const;

function style(size: number, family: string, ratio: number): TextStyle {
  return { fontSize: size, fontFamily: family, lineHeight: Math.round(size * ratio) };
}

export const typography = {
  display: style(32, fontFamily.bold, 1.2),
  h1: style(24, fontFamily.bold, 1.25),
  h2: style(20, fontFamily.semiBold, 1.3),
  h3: style(18, fontFamily.semiBold, 1.3),
  body: style(16, fontFamily.regular, 1.5),
  bodySmall: style(14, fontFamily.regular, 1.45),
  label: style(14, fontFamily.medium, 1.3),
  caption: style(12, fontFamily.medium, 1.3),
  button: style(16, fontFamily.semiBold, 1.2),
} as const;

export type TypographyVariant = keyof typeof typography;

export const maxFontScale = 1.4;
