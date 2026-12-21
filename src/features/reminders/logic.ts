import { format } from 'date-fns';

import { dayLabel, formatWhen, isDoneFor, zoned, type Item, type ItemType, type ReminderOffset } from '@/features/items/logic';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
export const SCHEDULE_LIMIT = 60;

export type Reminder = {
  fireKey: string;
  itemId: string;
  type: ItemType;
  title: string;
  body: string;
  eventAt: number;
  fireAt: number;
  expiresAt: number;
};

export type OffsetsByItem = Map<string, ReminderOffset[]>;

export function remindersFor(item: Item, offsets: readonly ReminderOffset[], uid: string, timeZone: string): Reminder[] {
  if (item.legacy || !item.assigneeUids.includes(uid) || isDoneFor(item, uid)) return [];
  const place = [item.clientName, item.location].filter(Boolean).join(', ');
  return offsets.map((offset) => {
    const fireAt = item.startAt - offset * MINUTE;
    const when = formatWhen(item, timeZone, fireAt);
    return {
      fireKey: `${item.id}:${offset}@${fireAt}`,
      itemId: item.id,
      type: item.type,
      title: item.title,
      body: place ? `${when} · ${place}` : when,
      eventAt: item.startAt,
      fireAt,
      expiresAt: item.endAt != null && item.endAt > item.startAt ? item.endAt : item.startAt + HOUR,
    };
  });
}

export function collectReminders(items: Item[], offsets: OffsetsByItem, uid: string, timeZone: string): Reminder[] {
  return items
    .flatMap((item) => remindersFor(item, offsets.get(item.id) ?? [], uid, timeZone))
    .sort((a, b) => a.fireAt - b.fireAt || a.fireKey.localeCompare(b.fireKey));
}

export function upcomingReminders(reminders: Reminder[], now: number, limit = SCHEDULE_LIMIT): Reminder[] {
  return reminders.filter((r) => r.fireAt > now).slice(0, limit);
}

export function dueReminders(reminders: Reminder[], now: number, dismissed: Record<string, number>): Reminder[] {
  const latest = new Map<string, Reminder>();
  for (const r of reminders) {
    if (r.fireAt > now || now >= r.expiresAt) continue;
    const seen = latest.get(r.itemId);
    if (!seen || r.fireAt > seen.fireAt) latest.set(r.itemId, r);
  }
  return [...latest.values()].filter((r) => !(r.fireKey in dismissed)).sort((a, b) => a.eventAt - b.eventAt);
}

export function relativeLabel(reminder: Pick<Reminder, 'type' | 'eventAt'>, now: number, timeZone: string): string {
  const task = reminder.type === 'task';
  const minutes = Math.round((reminder.eventAt - now) / MINUTE);
  if (minutes === 0) return task ? 'Due now' : 'Starts now';
  if (minutes < 0) return `${task ? 'Was due' : 'Started'} ${-minutes} min ago`;
  if (minutes < 60) return `${task ? 'Due' : 'Starts'} in ${minutes} min`;
  const time = format(zoned(reminder.eventAt, timeZone), 'h:mm a');
  return `${task ? 'Due' : 'Starts'} ${dayLabel(reminder.eventAt, timeZone, now).toLowerCase()}, ${time}`;
}

export function fireLabel(reminder: Pick<Reminder, 'fireAt'>, now: number, timeZone: string): string {
  return `${dayLabel(reminder.fireAt, timeZone, now)}, ${format(zoned(reminder.fireAt, timeZone), 'h:mm a')}`;
}

export function fireAtOf(identifier: string): number | null {
  const at = Number(identifier.slice(identifier.lastIndexOf('@') + 1));
  return Number.isFinite(at) && at > 0 ? at : null;
}

export function pruneExpired(record: Record<string, number>, now: number): Record<string, number> {
  return Object.fromEntries(Object.entries(record).filter(([, expiresAt]) => expiresAt > now));
}
