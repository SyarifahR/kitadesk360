import { format } from 'date-fns';

import { dateKey, toInstant } from '@/features/items/logic';

export function isMonth(value: string | undefined): value is string {
  return value != null && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value);
}

export function monthOf(ms: number, timeZone: string): string {
  return dateKey(ms, timeZone).slice(0, 7);
}

export function shiftMonth(month: string, by: number): string {
  const [year, number] = month.split('-').map(Number);
  return format(new Date(year, number - 1 + by, 1), 'yyyy-MM');
}

export function monthLabel(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return format(new Date(year, number - 1, 1), 'MMMM yyyy');
}

export function monthRange(month: string, timeZone: string): { start: number; end: number } {
  const start = toInstant(`${month}-01`, '00:00', timeZone);
  const end = toInstant(`${shiftMonth(month, 1)}-01`, '00:00', timeZone);
  if (start == null || end == null) throw new Error('Pick a valid month.');
  return { start, end };
}
