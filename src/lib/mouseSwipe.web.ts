import type { ScrollViewInstance } from 'react-native';

import { pageAfterSwipe } from './swipePage';

const DRAG_STARTS = 6;
const SLIDE_MS = 220;

export function listenToMouseSwipe(view: ScrollViewInstance | null, pages: number): () => void {
  const node = view?.getScrollableNode() as unknown as HTMLElement | null | undefined;
  if (!node || pages < 2) return () => undefined;
  let start: { x: number; left: number; page: number } | null = null;
  let dragged = false;
  let settle: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;

  const stop = () => {
    clearTimeout(settle);
    cancelAnimationFrame(frame);
  };
  const slideTo = (page: number) => {
    const from = node.scrollLeft;
    const to = page * node.clientWidth;
    const began = performance.now();
    const step = (time: number) => {
      const share = Math.min(1, Math.max(0, (time - began) / SLIDE_MS));
      node.scrollLeft = from + (to - from) * (1 - (1 - share) ** 3);
      if (share < 1) frame = requestAnimationFrame(step);
    };
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) frame = requestAnimationFrame(step);
    settle = setTimeout(() => {
      cancelAnimationFrame(frame);
      node.scrollLeft = page * node.clientWidth;
      node.style.scrollSnapType = '';
      dragged = false;
    }, SLIDE_MS + 30);
  };

  const down = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    dragged = false;
    start = { x: event.clientX, left: node.scrollLeft, page: Math.round(node.scrollLeft / node.clientWidth) };
  };
  const move = (event: PointerEvent) => {
    if (!start) return;
    const moved = event.clientX - start.x;
    if (!dragged && Math.abs(moved) < DRAG_STARTS) return;
    if (!dragged) {
      dragged = true;
      stop();
      node.style.scrollSnapType = 'none';
    }
    node.scrollLeft = start.left - moved;
  };
  const up = (event: PointerEvent) => {
    if (!start) return;
    const { x, page } = start;
    start = null;
    if (!dragged) return;
    slideTo(event.type === 'pointercancel' ? page : pageAfterSwipe(page, event.clientX - x, node.clientWidth, pages));
  };
  const click = (event: MouseEvent) => {
    if (!dragged) return;
    event.preventDefault();
    event.stopPropagation();
  };

  node.style.userSelect = 'none';
  node.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  node.addEventListener('click', click, true);
  return () => {
    stop();
    node.style.scrollSnapType = '';
    node.style.userSelect = '';
    node.removeEventListener('pointerdown', down);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    node.removeEventListener('click', click, true);
  };
}
