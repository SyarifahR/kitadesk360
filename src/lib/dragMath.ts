export function columnAfterDrag(from: number, translation: number, columnWidth: number, count: number): number {
  'worklet';
  if (columnWidth <= 0) return from;
  const moved = Math.round(translation / columnWidth);
  return Math.max(0, Math.min(count - 1, from + moved));
}

export function indexAfterDrag(from: number, translation: number, heights: number[], gap: number): number {
  'worklet';
  if (from < 0 || from >= heights.length) return from;
  let index = from;
  let remaining = translation;
  if (remaining > 0) {
    while (index < heights.length - 1) {
      const step = heights[index + 1] + gap;
      if (remaining < step / 2) break;
      remaining -= step;
      index += 1;
    }
  } else {
    while (index > 0) {
      const step = heights[index - 1] + gap;
      if (-remaining < step / 2) break;
      remaining += step;
      index -= 1;
    }
  }
  return index;
}

export function boardColumnAt(x: number, scrollX: number, step: number, count: number): number {
  'worklet';
  if (step <= 0) return -1;
  return Math.max(0, Math.min(count - 1, Math.floor((x + scrollX) / step)));
}

const EDGE = 48;
const MAX_SPEED = 12;

export function edgeSpeed(x: number, width: number): number {
  'worklet';
  if (width <= 0) return 0;
  if (x < EDGE) return -MAX_SPEED * Math.min(1, (EDGE - x) / EDGE);
  if (x > width - EDGE) return MAX_SPEED * Math.min(1, (x - width + EDGE) / EDGE);
  return 0;
}
