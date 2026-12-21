import { TZDate } from '@date-fns/tz';
import { addDays, format } from 'date-fns';

import { dateKey, dayLabel, zoned, type ActivityAction, type ItemType, type Visibility } from '@/features/items/logic';

export type Activity = {
  id: string;
  actorUid: string;
  action: ActivityAction;
  itemId: string;
  itemType: ItemType;
  itemTitle: string;
  visibility: Visibility;
  summary: string;
  createdAt: number | null;
};

export const activityVerbs: Record<ActivityAction, string> = {
  create: 'added',
  edit: 'edited',
  status: 'updated',
  reassign: 'changed the people on',
  delete: 'deleted',
  reorder: 'reordered',
  decline: 'declined',
  accept: 'accepted',
};

const TIME_CEILING = 9_999_999_999_999;

export function activityDocId(now: number, random: () => number = Math.random): string {
  const newestFirst = String(TIME_CEILING - Math.max(0, Math.min(TIME_CEILING, Math.floor(now)))).padStart(13, '0');
  const tail = Array.from({ length: 10 }, () => Math.floor(random() * 36).toString(36)).join('');
  return `-${newestFirst}-${tail}`;
}

export function newestFirst(list: Activity[]): Activity[] {
  return [...list].sort((a, b) => (b.createdAt ?? Infinity) - (a.createdAt ?? Infinity) || a.id.localeCompare(b.id));
}

export function recentActivity(list: Activity[], count: number): Activity[] {
  return newestFirst(list.filter((a) => a.action !== 'reorder')).slice(0, count);
}

export function agoLabel(ms: number | null, now: number, timeZone: string): string {
  if (ms == null) return 'Just now';
  const minutes = Math.floor((now - ms) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const time = format(zoned(ms, timeZone), 'h:mm a');
  if (dateKey(ms, timeZone) === dateKey(now, timeZone)) return `Today, ${time}`;
  return `${format(zoned(ms, timeZone), 'd MMM')}, ${time}`;
}

export type HistoryScope = 'team' | 'mine';

export const HISTORY_WHEN = ['any', 'today', 'days7', 'days30'] as const;
export type HistoryWhen = (typeof HISTORY_WHEN)[number];

export const historyWhenLabels: Record<HistoryWhen, string> = {
  any: 'Any time',
  today: 'Today',
  days7: 'Last 7 days',
  days30: 'Last 30 days',
};

export type HistoryFilters = { person: string; type: ItemType | 'all'; when: HistoryWhen };

export const EMPTY_HISTORY_FILTERS: HistoryFilters = { person: 'all', type: 'all', when: 'any' };

export type HistorySource = { visibility: 'team' } | { viewer: string };

export type HistoryStream = { source: HistorySource; list: Activity[]; lastId: string | null; done: boolean };

export function historySources(scope: HistoryScope, uid: string, seesAll: boolean): HistorySource[] {
  if (scope === 'mine') return [{ viewer: uid }];
  return seesAll ? [{ visibility: 'team' }, { viewer: uid }] : [{ visibility: 'team' }];
}

export function historyFrom(when: HistoryWhen, now: number, timeZone: string): number | null {
  if (when === 'any') return null;
  const local = zoned(now, timeZone);
  const today = new TZDate(local.getFullYear(), local.getMonth(), local.getDate(), 0, 0, 0, timeZone);
  const back = when === 'today' ? 0 : when === 'days7' ? 6 : 29;
  return addDays(today, -back).getTime();
}

export function timeOfActivityId(id: string): number | null {
  const match = id.match(/^-(\d{13})-/);
  return match ? TIME_CEILING - Number(match[1]) : null;
}

export function passedStart(lastId: string | null, from: number | null): boolean {
  if (lastId == null || from == null) return false;
  const time = timeOfActivityId(lastId);
  return time != null && time < from - 86_400_000;
}

export function inUnsortedEntries(streams: HistoryStream[]): boolean {
  return streams.some((s) => !s.done && s.lastId != null && timeOfActivityId(s.lastId) == null);
}

export function nextToLoad(streams: HistoryStream[]): number[] {
  const waiting = streams.map((s, index) => ({ s, index })).filter(({ s }) => !s.done);
  const fresh = waiting.filter(({ s }) => s.lastId == null);
  if (fresh.length) return fresh.map((w) => w.index);
  const earliest = waiting.map(({ s }) => s.lastId as string).reduce((min, id) => (id < min ? id : min), '~');
  return waiting.filter(({ s }) => s.lastId === earliest).map((w) => w.index);
}

export function visibleHistory(
  streams: HistoryStream[],
  scope: HistoryScope,
  uid: string,
  filters: HistoryFilters,
  from: number | null,
): Activity[] {
  const open = streams.filter((s) => !s.done);
  if (open.some((s) => s.lastId == null)) return [];
  const byId = new Map<string, Activity>();
  for (const stream of streams) {
    for (const entry of stream.list) {
      if (open.every((s) => entry.id <= (s.lastId as string))) byId.set(entry.id, entry);
    }
  }
  return newestFirst(
    [...byId.values()].filter(
      (a) =>
        (filters.person === 'all' || a.actorUid === filters.person) &&
        (filters.type === 'all' || a.itemType === filters.type) &&
        (from == null || a.createdAt == null || a.createdAt >= from) &&
        (a.action !== 'reorder' || (scope === 'mine' && a.actorUid === uid)) &&
        (scope === 'mine' || a.visibility !== 'private'),
    ),
  );
}

export type HistoryDay = { key: string; title: string; entries: Activity[] };

export function groupByDay(list: Activity[], now: number, timeZone: string): HistoryDay[] {
  const days = new Map<string, HistoryDay>();
  for (const entry of list) {
    const at = entry.createdAt ?? now;
    const key = dateKey(at, timeZone);
    const day = days.get(key) ?? { key, title: dayLabel(at, timeZone, now), entries: [] };
    day.entries.push(entry);
    days.set(key, day);
  }
  return [...days.values()];
}
