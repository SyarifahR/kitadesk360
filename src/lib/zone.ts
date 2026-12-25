import { tzOffset } from '@date-fns/tz';

const MINUTE = 60_000;
const BUCKET = 15 * MINUTE;
const MAX_CACHED = 5000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TOKENS = /yyyy|MMM|MM|dd|d|EEE|HH|h|mm|a/g;

const offsets = new Map<string, Map<number, number>>();

export type ZonePattern =
  | 'h:mm a'
  | 'HH:mm'
  | 'yyyy-MM-dd'
  | 'd MMM'
  | 'd MMM h:mm a'
  | 'EEE d MMM'
  | 'EEE d MMM yyyy'
  | 'EEE d MMM, h:mm a';

export function offsetAt(ms: number, timeZone: string): number {
  let known = offsets.get(timeZone);
  if (!known || known.size > MAX_CACHED) {
    known = new Map();
    offsets.set(timeZone, known);
  }
  const bucket = Math.floor(ms / BUCKET);
  const found = known.get(bucket);
  if (found !== undefined) return found;
  const offset = tzOffset(timeZone, new Date(bucket * BUCKET));
  known.set(bucket, offset);
  return offset;
}

function wallClock(ms: number, timeZone: string): Date {
  return new Date(ms + offsetAt(ms, timeZone) * MINUTE);
}

const pad = (n: number) => String(n).padStart(2, '0');

function part(token: string, wall: Date): string {
  switch (token) {
    case 'yyyy':
      return String(wall.getUTCFullYear());
    case 'MMM':
      return MONTHS[wall.getUTCMonth()];
    case 'MM':
      return pad(wall.getUTCMonth() + 1);
    case 'dd':
      return pad(wall.getUTCDate());
    case 'd':
      return String(wall.getUTCDate());
    case 'EEE':
      return WEEKDAYS[wall.getUTCDay()];
    case 'HH':
      return pad(wall.getUTCHours());
    case 'h':
      return String(wall.getUTCHours() % 12 || 12);
    case 'mm':
      return pad(wall.getUTCMinutes());
    default:
      return wall.getUTCHours() < 12 ? 'AM' : 'PM';
  }
}

export function formatIn(ms: number, timeZone: string, pattern: ZonePattern): string {
  const wall = wallClock(ms, timeZone);
  return pattern.replace(TOKENS, (token) => part(token, wall));
}

export function dayKeyIn(ms: number, timeZone: string, plusDays = 0): string {
  const wall = wallClock(ms, timeZone);
  return new Date(Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + plusDays)).toISOString().slice(0, 10);
}

export function dayStartIn(ms: number, timeZone: string, plusDays = 0): number {
  const wall = wallClock(ms, timeZone);
  const midnight = Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + plusDays);
  const guess = midnight - offsetAt(ms, timeZone) * MINUTE;
  return midnight - offsetAt(guess, timeZone) * MINUTE;
}

export function minuteOfDayIn(ms: number, timeZone: string): number {
  const wall = wallClock(ms, timeZone);
  return wall.getUTCHours() * 60 + wall.getUTCMinutes();
}

export function weekdayIn(ms: number, timeZone: string): number {
  return wallClock(ms, timeZone).getUTCDay();
}
