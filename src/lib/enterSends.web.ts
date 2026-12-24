import type { TextInputKeyPressEvent } from 'react-native';

export function enterSends(event: TextInputKeyPressEvent): boolean {
  const key = event.nativeEvent as unknown as KeyboardEvent;
  if (key.key !== 'Enter' || key.shiftKey || key.isComposing) return false;
  if (!window.matchMedia('(pointer: fine)').matches) return false;
  event.preventDefault();
  return true;
}
