import { dayKeyIn, dayStartIn, weekdayIn } from '@/lib/zone';

import {
  compareByTime,
  dateKey,
  dayLabel,
  isDoneFor,
  isOverdue,
  isTheirWork,
  ITEM_TYPES,
  typeLabels,
  type Item,
  type ItemType,
} from './logic';

export const WHEN_FILTERS = ['any', 'overdue', 'today', 'week', 'next7', 'later'] as const;
export type WhenFilter = (typeof WHEN_FILTERS)[number];

export const whenLabels: Record<WhenFilter, string> = {
  any: 'Any time',
  overdue: 'Overdue',
  today: 'Today',
  week: 'This week',
  next7: 'Next 7 days',
  later: 'After this week',
};

export const GROUP_BY = ['person', 'date', 'type'] as const;
export type GroupBy = (typeof GROUP_BY)[number];

export type TypeFilter = ItemType | 'all';

export type ItemFilters = {
  type: TypeFilter;
  when: WhenFilter;
};

export const EMPTY_FILTERS: ItemFilters = { type: 'all', when: 'any' };

export function activeFilterCount(filters: ItemFilters): number {
  return (filters.type === 'all' ? 0 : 1) + (filters.when === 'any' ? 0 : 1);
}

export function weekEnd(now: number, timeZone: string): number {
  return dayStartIn(now, timeZone, 7 - ((weekdayIn(now, timeZone) + 6) % 7));
}

export function matchesWhen(item: Item, when: WhenFilter, now: number, timeZone: string): boolean {
  if (when === 'any') return true;
  if (when === 'overdue') return isOverdue(item, now);
  const today = dayStartIn(now, timeZone);
  const tomorrow = dayStartIn(now, timeZone, 1);
  if (when === 'today') return item.startAt >= today && item.startAt < tomorrow;
  if (when === 'week') return item.startAt >= today && item.startAt < weekEnd(now, timeZone);
  if (when === 'next7') return item.startAt >= now && item.startAt < now + 7 * 24 * 60 * 60 * 1000;
  return item.startAt >= weekEnd(now, timeZone);
}

export function applyFilters(items: Item[], filters: ItemFilters, now: number, timeZone: string): Item[] {
  return items.filter(
    (item) => (filters.type === 'all' || item.type === filters.type) && matchesWhen(item, filters.when, now, timeZone),
  );
}

export type ItemGroup = {
  key: string;
  title: string;
  personUid?: string;
  items: Item[];
  overdue: number;
};

type GroupOptions = {
  now: number;
  timeZone: string;
  closed: boolean;
  myUid: string;
  nameOf: (uid: string) => string | undefined;
  onlyPeople?: string[];
};

function sortItems(items: Item[], closed: boolean): Item[] {
  return closed ? [...items].sort((a, b) => b.startAt - a.startAt) : [...items].sort(compareByTime);
}

function finish(key: string, title: string, items: Item[], options: GroupOptions, personUid?: string): ItemGroup {
  const sorted = sortItems(items, options.closed);
  return {
    key,
    title,
    personUid,
    items: sorted,
    overdue: options.closed ? 0 : sorted.filter((i) => isOverdue(i, options.now) && (!personUid || isTheirWork(i, personUid))).length,
  };
}

function dateBucket(item: Item, options: GroupOptions): { key: string; title: string; rank: number } {
  const { now, timeZone } = options;
  if (options.closed) {
    const key = dateKey(item.startAt, timeZone);
    return { key, title: dayLabel(item.startAt, timeZone, now), rank: -item.startAt };
  }
  if (isOverdue(item, now)) return { key: 'overdue', title: 'Overdue', rank: 0 };
  const key = dateKey(item.startAt, timeZone);
  if (key === dateKey(now, timeZone)) return { key: 'today', title: 'Today', rank: 1 };
  if (key === dayKeyIn(now, timeZone, 1)) return { key: 'tomorrow', title: 'Tomorrow', rank: 2 };
  if (item.startAt < weekEnd(now, timeZone)) return { key: 'week', title: 'Later this week', rank: 3 };
  if (item.startAt < now) return { key: 'earlier', title: 'Earlier', rank: 0.5 };
  return { key: 'later', title: 'Later', rank: 4 };
}

export function groupItems(items: Item[], groupBy: GroupBy, options: GroupOptions): ItemGroup[] {
  if (groupBy === 'type') {
    return ITEM_TYPES.map((type) => ({ type, list: items.filter((i) => i.type === type) }))
      .filter((g) => g.list.length > 0)
      .map((g) => finish(g.type, `${typeLabels[g.type]}s`, g.list, options));
  }

  if (groupBy === 'date') {
    const buckets = new Map<string, { title: string; rank: number; list: Item[] }>();
    for (const item of items) {
      const b = dateBucket(item, options);
      const entry = buckets.get(b.key) ?? { title: b.title, rank: b.rank, list: [] };
      entry.list.push(item);
      buckets.set(b.key, entry);
    }
    return [...buckets.entries()]
      .sort((a, b) => a[1].rank - b[1].rank)
      .map(([key, b]) => finish(key, b.title, b.list, options));
  }

  const byPerson = new Map<string, Item[]>();
  for (const item of items) {
    for (const uid of item.assigneeUids) {
      if (options.onlyPeople && options.onlyPeople.length > 0 && !options.onlyPeople.includes(uid)) continue;
      if (!options.closed && isDoneFor(item, uid)) continue;
      const list = byPerson.get(uid) ?? [];
      list.push(item);
      byPerson.set(uid, list);
    }
  }
  const titleOf = (uid: string) => options.nameOf(uid) ?? 'Former team member';
  return [...byPerson.entries()]
    .sort(([a], [b]) => (a === options.myUid ? -1 : b === options.myUid ? 1 : titleOf(a).localeCompare(titleOf(b))))
    .map(([uid, list]) => finish(`person-${uid}`, titleOf(uid), list, options, uid));
}
