const SWIPE_SHARE = 0.12;

export function pageAfterSwipe(startPage: number, moved: number, width: number, pages: number): number {
  if (width <= 0 || Math.abs(moved) < width * SWIPE_SHARE) return startPage;
  const next = moved < 0 ? startPage + 1 : startPage - 1;
  return Math.max(0, Math.min(pages - 1, next));
}
