import type { ViewStyle } from 'react-native';

export function scrollPadding(top: number): ViewStyle | null {
  return { scrollPaddingTop: top + 8, scrollPaddingBottom: 8 } as ViewStyle;
}
