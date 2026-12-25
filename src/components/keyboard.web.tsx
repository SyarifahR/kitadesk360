import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

export function KeyboardProvider({ children }: { children: ReactNode }) {
  return children;
}

export function KeyboardStick({ children }: { children: ReactNode }) {
  return children;
}

type Props = { style?: StyleProp<ViewStyle>; children: ReactNode };

export function KeyboardLift({ style, children }: Props) {
  return <View style={style}>{children}</View>;
}
