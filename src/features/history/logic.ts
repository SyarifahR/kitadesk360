import { format } from 'date-fns';

import { dateKey, zoned, type ActivityAction, type ItemType, type Visibility } from '@/features/items/logic';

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
