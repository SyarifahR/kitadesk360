import type { DragStart } from './dragStart';

export function dragStart(): DragStart {
  const mouse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches;
  return mouse ? { minDistance: 6 } : { activateAfterLongPress: 250 };
}

export function holdScrollWhile(dragging: () => boolean): () => void {
  if (typeof document === 'undefined') return () => undefined;
  const hold = (event: TouchEvent) => {
    if (dragging() && event.cancelable) event.preventDefault();
  };
  document.addEventListener('touchmove', hold, { passive: false });
  return () => document.removeEventListener('touchmove', hold);
}
