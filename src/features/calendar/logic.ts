import type { Item } from '@/features/items/logic';
import { dateKey, hasEnd, toInstant, withMyRank } from '@/features/items/logic';
import { dayKeyIn, minuteOfDayIn } from '@/lib/zone';
import { sortByRank } from '@/features/items/ranking';

export const CALENDAR_VIEWS = ['day', 'week', 'month'] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

export const calendarViewLabels: Record<CalendarView, string> = { day: 'Day', week: 'Week', month: 'Month' };

export const MINUTES_IN_DAY = 24 * 60;
export const MIN_BLOCK_MINUTES = 30;
export const SLOT_MINUTES = 30;

const DAY_MS = 86_400_000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export type PersonFilter = 'all' | 'mine' | `member:${string}`;

function keyToUtc(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function utcToKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDaysToKey(key: string, days: number): string {
  return utcToKey(new Date(keyToUtc(key).getTime() + days * DAY_MS));
}

export function weekdayOf(key: string): number {
  return keyToUtc(key).getUTCDay();
}

export function weekStartKey(key: string): string {
  return addDaysToKey(key, -((weekdayOf(key) + 6) % 7));
}

export function weekKeys(key: string): string[] {
  const start = weekStartKey(key);
  return Array.from({ length: 7 }, (_, i) => addDaysToKey(start, i));
}

export function monthGridKeys(key: string): string[] {
  const first = `${key.slice(0, 7)}-01`;
  const start = weekStartKey(first);
  return Array.from({ length: 42 }, (_, i) => addDaysToKey(start, i));
}

export function addMonthsToKey(key: string, months: number): string {
  const date = keyToUtc(key);
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return utcToKey(target);
}

export function shiftAnchor(view: CalendarView, key: string, direction: 1 | -1): string {
  if (view === 'day') return addDaysToKey(key, direction);
  if (view === 'week') return addDaysToKey(key, 7 * direction);
  return addMonthsToKey(key, direction);
}

export function sameMonth(a: string, b: string): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

export function dayNumber(key: string): number {
  return Number(key.slice(8, 10));
}

export function weekdayShort(key: string): string {
  return WEEKDAYS[weekdayOf(key)];
}

export function weekdayLetters(): string[] {
  return ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
}

export function longDayLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${weekdayShort(key)} ${dayNumber(key)} ${SHORT_MONTHS[m - 1]} ${y}`;
}

export function rangeTitle(view: CalendarView, key: string): string {
  const [y, m] = key.split('-').map(Number);
  if (view === 'month') return `${MONTHS[m - 1]} ${y}`;
  if (view === 'day') return longDayLabel(key);
  const days = weekKeys(key);
  const first = days[0];
  const last = days[6];
  const [fy, fm] = first.split('-').map(Number);
  const [ly, lm] = last.split('-').map(Number);
  if (fy !== ly) return `${dayNumber(first)} ${SHORT_MONTHS[fm - 1]} ${fy} – ${dayNumber(last)} ${SHORT_MONTHS[lm - 1]} ${ly}`;
  if (fm !== lm) return `${dayNumber(first)} ${SHORT_MONTHS[fm - 1]} – ${dayNumber(last)} ${SHORT_MONTHS[lm - 1]} ${ly}`;
  return `${dayNumber(first)} – ${dayNumber(last)} ${SHORT_MONTHS[lm - 1]} ${ly}`;
}

export function matchesPerson(item: Pick<Item, 'assigneeUids' | 'createdBy'>, filter: PersonFilter, uid: string): boolean {
  if (filter === 'all') return true;
  if (filter === 'mine') return item.assigneeUids.includes(uid) || item.createdBy === uid;
  return item.assigneeUids.includes(filter.slice('member:'.length));
}

export function itemsByDay(items: Item[], timeZone: string): Map<string, Item[]> {
  const map = new Map<string, Item[]>();
  for (const item of [...items].sort((a, b) => a.startAt - b.startAt || a.title.localeCompare(b.title))) {
    const key = dateKey(item.startAt, timeZone);
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  }
  return map;
}

export type DayBlock = {
  item: Item;
  start: number;
  end: number;
  at: number;
  length: number;
  cluster: number;
  column: number;
  columns: number;
};

export function assignColumns(ordered: DayBlock[]): void {
  ordered.forEach((block, index) => {
    const taken = new Set(
      ordered.slice(0, index).filter((b) => b.start < block.end && block.start < b.end).map((b) => b.column),
    );
    let column = 0;
    while (taken.has(column)) column += 1;
    block.column = column;
  });
  const width = ordered.reduce((max, b) => Math.max(max, b.column + 1), 1);
  for (const b of ordered) b.columns = width;
}

export function layoutDay(items: Item[], key: string, timeZone: string, uid = ''): DayBlock[] {
  const dayStart = toInstant(key, '00:00', timeZone);
  if (dayStart == null) return [];
  const blocks = items
    .map((item) => {
      const start = item.startAt > dayStart ? minuteOfDayIn(item.startAt, timeZone) : 0;
      const length = item.endAt != null && item.endAt > item.startAt ? Math.round((item.endAt - item.startAt) / 60_000) : hasEnd(item.type) ? 60 : 0;
      const rawEnd = item.endAt != null && item.endAt > item.startAt ? (dayKeyIn(item.endAt, timeZone) > key ? MINUTES_IN_DAY : minuteOfDayIn(item.endAt, timeZone)) : start;
      const end = Math.min(MINUTES_IN_DAY, Math.max(rawEnd, start + MIN_BLOCK_MINUTES));
      return { item, start: Math.min(start, MINUTES_IN_DAY - MIN_BLOCK_MINUTES), end, at: start, length, cluster: 0, column: 0, columns: 1 };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);

  let cluster: DayBlock[] = [];
  let clusterEnd = -1;
  let clusterId = 0;
  const finish = () => {
    const byId = new Map(cluster.map((b) => [b.item.id, b]));
    assignColumns(sortByRank(cluster.map((b) => withMyRank(b.item, uid))).map((i) => byId.get(i.id) as DayBlock));
    cluster = [];
    clusterId += 1;
  };
  for (const block of blocks) {
    if (cluster.length && block.start >= clusterEnd) finish();
    block.cluster = clusterId;
    cluster.push(block);
    clusterEnd = Math.max(clusterEnd, block.end);
  }
  if (cluster.length) finish();
  return blocks;
}

export function slotTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(MINUTES_IN_DAY - SLOT_MINUTES, minutes));
  const slot = Math.floor(clamped / SLOT_MINUTES) * SLOT_MINUTES;
  return `${String(Math.floor(slot / 60)).padStart(2, '0')}:${String(slot % 60).padStart(2, '0')}`;
}

export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function hourLabel(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}
