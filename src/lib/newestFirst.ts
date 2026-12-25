export const TIME_CEILING = 9_999_999_999_999;

export function newestFirstId(now: number = Date.now(), random: () => number = Math.random): string {
  const reversed = String(TIME_CEILING - Math.max(0, Math.min(TIME_CEILING, Math.floor(now)))).padStart(13, '0');
  const tail = Array.from({ length: 10 }, () => Math.floor(random() * 36).toString(36)).join('');
  return `-${reversed}-${tail}`;
}
