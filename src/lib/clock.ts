export type Period = 'AM' | 'PM';

export function clockTime(minutes: number): string {
  const total = Math.max(0, Math.min(24 * 60 - 1, Math.round(minutes)));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function splitTime(time: string): { hour: string; minute: string; period: Period } {
  const match = time.match(/^(\d{2}):(\d{2})$/);
  if (!match) return { hour: '', minute: '', period: 'AM' };
  const hours = Number(match[1]);
  return { hour: String(hours % 12 || 12), minute: match[2], period: hours < 12 ? 'AM' : 'PM' };
}

export function joinTime(hour: string, minute: string, period: Period): string | null {
  if (!/^\d{1,2}$/.test(hour) || !/^\d{0,2}$/.test(minute)) return null;
  const h = Number(hour);
  const m = Number(minute || '0');
  if (h > 23 || m > 59) return null;
  if (h === 0 || h > 12) return clockTime(h * 60 + m);
  return clockTime(((h % 12) + (period === 'PM' ? 12 : 0)) * 60 + m);
}
