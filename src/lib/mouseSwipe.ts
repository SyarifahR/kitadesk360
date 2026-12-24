import type { ScrollViewInstance } from 'react-native';

export function listenToMouseSwipe(_view: ScrollViewInstance | null, _pages: number): () => void {
  return () => undefined;
}
