import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { KeyboardAvoidingView, KeyboardProvider, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export { KeyboardProvider };

type Props = { style?: StyleProp<ViewStyle>; children: ReactNode };

export function KeyboardStick({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom }}>{children}</KeyboardStickyView>;
}

export function KeyboardLift({ style, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="translate-with-padding" keyboardVerticalOffset={-insets.bottom} style={style}>
      {children}
    </KeyboardAvoidingView>
  );
}
