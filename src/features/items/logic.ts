import { TZDate } from '@date-fns/tz';
import { addMinutes, format } from 'date-fns';

import type { Permission } from '@/features/organisation/logic';
import { dayKeyIn, formatIn } from '@/lib/zone';

export const ITEM_TYPES = ['appointment', 'meeting', 'task'] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const STATUSES = ['todo', 'in_progress', 'done', 'cancelled'] as const;
export type ItemStatus = (typeof STATUSES)[number];

export const OPEN_STATUSES: readonly ItemStatus[] = ['todo', 'in_progress'];

export const REMINDER_OFFSETS = [0, 10, 30, 60, 1440] as const;
export type ReminderOffset = (typeof REMINDER_OFFSETS)[number];

export const VISIBILITIES = ['team', 'people', 'private'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const visibilityLabels: Record<Visibility, string> = {
  team: 'Everyone in the team',
  people: 'Chosen people',
  private: 'Only me',
};

export const ITEM_LIMITS = {
  assignees: 50,
  viewers: 80,
  mentions: 20,
  comment: 1000,
  declineReason: 300,
  title: 100,
  notes: 2000,
  clientName: 100,
  clientPhone: 30,
  location: 200,
  attendees: 50,
} as const;

export const typeLabels: Record<ItemType, string> = {
  appointment: 'Appointment',
  meeting: 'Meeting',
  task: 'Task',
};

export function aType(type: ItemType): string {
  const label = typeLabels[type].toLowerCase();
  return `${/^[aeiou]/.test(label) ? 'an' : 'a'} ${label}`;
}

export function assignedText(type: ItemType, asPic: boolean): string {
  return `${asPic ? 'Made you the PIC of' : 'Added you to'} ${aType(type)}. Accept it or send feedback.`;
}

export const typeIcons = {
  appointment: 'handshake',
  meeting: 'groups',
  task: 'task-alt',
} as const satisfies Record<ItemType, string>;

export const priorityLabels: Record<Priority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

export const statusLabels: Record<ItemStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
  cancelled: 'Cancelled',
};

export const reminderLabels: Record<ReminderOffset, string> = {
  0: 'At the time',
  10: '10 minutes before',
  30: '30 minutes before',
  60: '1 hour before',
  1440: '1 day before',
};

export type Item = {
  id: string;
  type: ItemType;
  title: string;
  notes: string;
  priority: Priority;
  status: ItemStatus;
  startAt: number;
  endAt: number | null;
  picUid: string;
  assigneeUids: string[];
  visibility: Visibility;
  viewerUids: string[];
  declinedUids: string[];
  acceptedUids: string[];
  doneUids: string[];
  rankBy: Record<string, number>;
  createdBy: string;
  clientId: string | null;
  clientName: string | null;
  clientPhone: string | null;
  location: string | null;
  sortOrder: number;
  demo: boolean;
  legacy: boolean;
  schemaVersion: number;
};

export type ItemFields = Omit<Item, 'id' | 'createdBy' | 'demo' | 'legacy' | 'schemaVersion'>;

export type ItemDraft = {
  type: ItemType;
  title: string;
  notes: string;
  priority: Priority;
  status: ItemStatus;
  date: string;
  startTime: string;
  endTime: string;
  picUid: string;
  memberUids: string[];
  visibility: Visibility;
  sharedWithUids: string[];
  clientId: string | null;
  clientName: string;
  clientPhone: string;
  location: string;
  reminderOffsets: ReminderOffset[];
};

export type ItemErrors = Partial<Record<'title' | 'notes' | 'date' | 'endTime' | 'clientName' | 'clientPhone' | 'location' | 'picUid' | 'memberUids', string>>;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isOpen(status: ItemStatus): boolean {
  return OPEN_STATUSES.includes(status);
}

export function hasEnd(type: ItemType): boolean {
  return type !== 'task';
}

export function hasClient(type: ItemType): boolean {
  return type !== 'meeting';
}

function parseDate(date: string): [number, number, number] | null {
  if (!DATE_PATTERN.test(date)) return null;
  const [y, m, d] = date.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null;
  return [y, m - 1, d];
}

export function toInstant(date: string, time: string, timeZone: string): number | null {
  const parts = parseDate(date);
  if (!parts || !TIME_PATTERN.test(time)) return null;
  const [h, min] = time.split(':').map(Number);
  return new TZDate(parts[0], parts[1], parts[2], h, min, 0, timeZone).getTime();
}

export function zoned(ms: number, timeZone: string): TZDate {
  return new TZDate(ms, timeZone);
}

export function dateKey(ms: number, timeZone: string): string {
  return formatIn(ms, timeZone, 'yyyy-MM-dd');
}

export function timeKey(ms: number, timeZone: string): string {
  return formatIn(ms, timeZone, 'HH:mm');
}

export function addMinutesToTime(time: string, minutes: number): string {
  if (!TIME_PATTERN.test(time)) return time;
  const [h, m] = time.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutes);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function minutesBetween(start: string, end: string): number {
  if (!TIME_PATTERN.test(start) || !TIME_PATTERN.test(end)) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  return eh * 60 + em - (sh * 60 + sm);
}

export function lengthOf(start: string, end: string): number {
  return end > start ? minutesBetween(start, end) : 60;
}

export function nextSlot(now: number, timeZone: string, stepMinutes = 30): { date: string; time: string } {
  const local = zoned(now, timeZone);
  const minutes = local.getHours() * 60 + local.getMinutes();
  const rounded = Math.ceil((minutes + 1) / stepMinutes) * stepMinutes;
  const slot = addMinutes(new TZDate(local.getFullYear(), local.getMonth(), local.getDate(), 0, 0, 0, timeZone), rounded);
  return { date: format(slot, 'yyyy-MM-dd'), time: format(slot, 'HH:mm') };
}

export function newDraft(options: {
  type: ItemType;
  now: number;
  timeZone: string;
  picUid: string;
  date?: string;
  time?: string;
}): ItemDraft {
  const slot = nextSlot(options.now, options.timeZone);
  const date = options.date && parseDate(options.date) ? options.date : slot.date;
  const startTime = options.time && TIME_PATTERN.test(options.time) ? options.time : slot.time;
  return {
    type: options.type,
    title: '',
    notes: '',
    priority: 'medium',
    status: 'todo',
    date,
    startTime,
    endTime: addMinutesToTime(startTime, 60),
    picUid: options.picUid,
    memberUids: [],
    visibility: 'team',
    sharedWithUids: [],
    clientId: null,
    clientName: '',
    clientPhone: '',
    location: '',
    reminderOffsets: defaultReminders(options.type),
  };
}

export function defaultReminders(type: ItemType): ReminderOffset[] {
  return type === 'task' ? [0] : [30];
}

export function changeType(draft: ItemDraft, type: ItemType): ItemDraft {
  const untouched = draft.reminderOffsets.join() === defaultReminders(draft.type).join();
  return { ...draft, type, reminderOffsets: untouched ? defaultReminders(type) : draft.reminderOffsets };
}

export function itemToDraft(item: Item, timeZone: string): ItemDraft {
  return {
    type: item.type,
    title: item.title,
    notes: item.notes,
    priority: item.priority,
    status: item.status,
    date: dateKey(item.startAt, timeZone),
    startTime: timeKey(item.startAt, timeZone),
    endTime: item.endAt != null ? timeKey(item.endAt, timeZone) : addMinutesToTime(timeKey(item.startAt, timeZone), 60),
    picUid: item.picUid,
    memberUids: item.assigneeUids.filter((u) => u !== item.picUid),
    visibility: item.visibility,
    sharedWithUids:
      item.visibility === 'people'
        ? item.viewerUids.filter((u) => u !== item.createdBy && !item.assigneeUids.includes(u))
        : [],
    clientId: item.clientId,
    clientName: item.clientName ?? '',
    clientPhone: item.clientPhone ?? '',
    location: item.location ?? '',
    reminderOffsets: defaultReminders(item.type),
  };
}

export function duplicateDraft(item: Item, timeZone: string): ItemDraft {
  return { ...itemToDraft(item, timeZone), title: copyTitle(item.title), status: 'todo' };
}

export function copyTitle(title: string): string {
  const next = `${title} (copy)`;
  return next.length <= ITEM_LIMITS.title ? next : title;
}

function tooLong(value: string, max: number) {
  return value.trim().length > max;
}

export function sameSchedule(a: ItemDraft, b: ItemDraft): boolean {
  return a.type === b.type && a.date === b.date && a.startTime === b.startTime && a.endTime === b.endTime;
}

export function validateItemDraft(draft: ItemDraft, saved?: ItemDraft): ItemErrors {
  const errors: ItemErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = 'Give it a short title.';
  else if (title.length > ITEM_LIMITS.title) errors.title = `Keep the title under ${ITEM_LIMITS.title} characters.`;
  if (tooLong(draft.notes, ITEM_LIMITS.notes)) errors.notes = `Keep notes under ${ITEM_LIMITS.notes} characters.`;
  if (!parseDate(draft.date)) errors.date = 'Pick a date.';
  if (hasEnd(draft.type) && TIME_PATTERN.test(draft.startTime) && TIME_PATTERN.test(draft.endTime)) {
    if (draft.endTime <= draft.startTime && !(saved && sameSchedule(draft, saved))) errors.endTime = 'End time must be after the start time.';
  }
  if (draft.visibility !== 'private') {
    if (!draft.picUid) errors.picUid = 'Choose the person in charge (PIC).';
    if (unique(draft.memberUids).filter((u) => u !== draft.picUid).length > ITEM_LIMITS.assignees - 1) {
      errors.memberUids = `Choose up to ${ITEM_LIMITS.assignees - 1} people.`;
    }
  }
  if (hasClient(draft.type)) {
    if (tooLong(draft.clientName, ITEM_LIMITS.clientName)) errors.clientName = 'That name is too long.';
    if (tooLong(draft.clientPhone, ITEM_LIMITS.clientPhone)) errors.clientPhone = 'That number is too long.';
    else if (draft.clientPhone.trim() && !/^(?=.*\d)\(?\+?[\d\s()-]+$/.test(draft.clientPhone.trim())) {
      errors.clientPhone = 'Use digits, spaces, + or - only.';
    }
  }
  if (draft.type !== 'task' && tooLong(draft.location, ITEM_LIMITS.location)) errors.location = 'That location is too long.';
  return errors;
}

function optional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function unique(list: string[]): string[] {
  return [...new Set(list.filter(Boolean))];
}

export function peopleFor(
  draft: Pick<ItemDraft, 'visibility' | 'picUid' | 'memberUids' | 'sharedWithUids'>,
  creatorUid: string,
) {
  if (draft.visibility === 'private') return { picUid: creatorUid, assigneeUids: [creatorUid], viewerUids: [creatorUid] };
  const assigneeUids = unique([draft.picUid, ...draft.memberUids]).slice(0, ITEM_LIMITS.assignees);
  const extra = draft.visibility === 'people' ? draft.sharedWithUids : [];
  return {
    picUid: draft.picUid,
    assigneeUids,
    viewerUids: unique([creatorUid, ...assigneeUids, ...extra]).slice(0, ITEM_LIMITS.viewers),
  };
}

export function acceptedAfter(assigneeUids: string[], creatorUid: string, before: string[] = []): string[] {
  const kept = before.filter((u) => assigneeUids.includes(u) && u !== creatorUid);
  return assigneeUids.includes(creatorUid) ? [creatorUid, ...kept] : kept;
}

export function rankAfter(rankBy: Record<string, number>, acceptedUids: string[]): Record<string, number> {
  return Object.fromEntries(Object.entries(rankBy).filter(([u]) => acceptedUids.includes(u)));
}

export function draftToFields(
  draft: ItemDraft,
  timeZone: string,
  sortOrder: number,
  creatorUid: string,
  declinedUids: string[] = [],
  previous?: Pick<Item, 'acceptedUids' | 'rankBy' | 'doneUids'>,
): ItemFields {
  const people = peopleFor(draft, creatorUid);
  const acceptedUids = acceptedAfter(people.assigneeUids, creatorUid, previous?.acceptedUids);
  const startAt = toInstant(draft.date, draft.startTime, timeZone);
  if (startAt == null) throw new Error('Pick a valid date and time.');
  const endAt = hasEnd(draft.type) ? toInstant(draft.date, draft.endTime, timeZone) : null;
  return {
    type: draft.type,
    title: draft.title.trim(),
    notes: draft.notes.trim(),
    priority: draft.priority,
    status: draft.status,
    startAt,
    endAt,
    ...people,
    visibility: draft.visibility,
    declinedUids,
    acceptedUids,
    doneUids: (previous?.doneUids ?? []).filter((u) => acceptedUids.includes(u)),
    rankBy: rankAfter(previous?.rankBy ?? {}, acceptedUids),
    clientId: hasClient(draft.type) && draft.clientName.trim() ? draft.clientId : null,
    clientName: hasClient(draft.type) ? optional(draft.clientName) : null,
    clientPhone: hasClient(draft.type) ? optional(draft.clientPhone) : null,
    location: draft.type === 'task' ? null : optional(draft.location),
    sortOrder,
  };
}

export function toggleValue<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export function isOverdue(item: Pick<Item, 'status' | 'startAt' | 'endAt'>, now: number): boolean {
  return isOpen(item.status) && (item.endAt ?? item.startAt) < now;
}

const priorityRank: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export function compareByTime(a: Item, b: Item): number {
  return a.startAt - b.startAt || priorityRank[a.priority] - priorityRank[b.priority] || a.title.localeCompare(b.title);
}

export function isTheirWork(item: Item, uid: string): boolean {
  return item.assigneeUids.includes(uid) && !isDoneFor(item, uid) && (item.legacy || hasAccepted(item, uid));
}

export function isInvolved(item: Pick<Item, 'assigneeUids' | 'createdBy'>, uid: string): boolean {
  return item.createdBy === uid || item.assigneeUids.includes(uid);
}

export type Schedule = { date: string; startTime: string; endTime: string };

export function scheduleOf(item: Pick<Item, 'startAt' | 'endAt'>, timeZone: string): Schedule {
  const startTime = timeKey(item.startAt, timeZone);
  return {
    date: dateKey(item.startAt, timeZone),
    startTime,
    endTime: item.endAt != null ? timeKey(item.endAt, timeZone) : addMinutesToTime(startTime, 60),
  };
}

export function scheduleError(type: ItemType, schedule: Schedule): string | null {
  if (!parseDate(schedule.date) || !TIME_PATTERN.test(schedule.startTime)) return 'Pick a date and time.';
  if (hasEnd(type) && schedule.endTime <= schedule.startTime) return 'End time must be after the start time.';
  return null;
}

export function rescheduledFields(item: Item, schedule: Schedule, timeZone: string): ItemFields {
  const problem = scheduleError(item.type, schedule);
  const startAt = toInstant(schedule.date, schedule.startTime, timeZone);
  if (problem || startAt == null) throw new Error(problem ?? 'Pick a date and time.');
  return {
    ...itemFieldsOf(item),
    startAt,
    endAt: hasEnd(item.type) ? toInstant(schedule.date, schedule.endTime, timeZone) : null,
  };
}

export function rescheduleText(
  before: Pick<Item, 'startAt' | 'endAt'>,
  after: Pick<Item, 'type' | 'startAt' | 'endAt'>,
  timeZone: string,
): string | null {
  if (before.startAt === after.startAt && before.endAt === after.endAt) return null;
  const start = formatIn(after.startAt, timeZone, 'EEE d MMM, h:mm a');
  if (after.type === 'task' || after.endAt == null) return `New due time: ${start}`;
  return `New time: ${start} to ${formatIn(after.endAt, timeZone, 'h:mm a')}`;
}

export function hasAccepted(item: Pick<Item, 'acceptedUids'>, uid: string): boolean {
  return item.acceptedUids.includes(uid);
}

export function isAwaiting(item: Pick<Item, 'assigneeUids' | 'acceptedUids'>, uid: string): boolean {
  return item.assigneeUids.includes(uid) && !item.acceptedUids.includes(uid);
}

export function awaitingUids(item: Pick<Item, 'assigneeUids' | 'acceptedUids'>): string[] {
  return item.assigneeUids.filter((u) => !item.acceptedUids.includes(u));
}

export function isPic(item: Pick<Item, 'picUid'>, uid: string): boolean {
  return item.picUid === uid;
}

export function canEditItem(item: Pick<Item, 'acceptedUids' | 'createdBy' | 'picUid'>, uid: string): boolean {
  return item.createdBy === uid || (item.picUid === uid && item.acceptedUids.includes(uid));
}

export function canSetStatus(item: Pick<Item, 'acceptedUids' | 'picUid' | 'legacy'>, uid: string): boolean {
  return !item.legacy && item.picUid === uid && item.acceptedUids.includes(uid);
}

export function canTickMine(item: Pick<Item, 'acceptedUids' | 'picUid' | 'legacy' | 'status'>, uid: string): boolean {
  return !item.legacy && item.picUid !== uid && item.acceptedUids.includes(uid) && isOpen(item.status);
}

export function canTickPart(item: Pick<Item, 'acceptedUids' | 'picUid' | 'legacy'>, uid: string): boolean {
  return !item.legacy && item.picUid !== uid && item.acceptedUids.includes(uid);
}

export function canSeeTicks(item: Pick<Item, 'picUid' | 'createdBy'>, uid: string): boolean {
  return item.picUid === uid || item.createdBy === uid;
}

export function canComment(item: Pick<Item, 'assigneeUids' | 'createdBy' | 'legacy'>, uid: string): boolean {
  return !item.legacy && isInvolved(item, uid);
}

export function involvedUids(item: Pick<Item, 'assigneeUids' | 'createdBy'>): string[] {
  return unique([item.createdBy, ...item.assigneeUids]);
}

export function isDoneFor(item: Pick<Item, 'status' | 'picUid' | 'doneUids'>, uid: string): boolean {
  if (!isOpen(item.status)) return true;
  return item.picUid !== uid && item.doneUids.includes(uid);
}

export function forMe<T extends Item>(item: T, uid: string): T {
  const status: ItemStatus = isOpen(item.status) && item.picUid !== uid && item.doneUids.includes(uid) ? 'done' : item.status;
  return { ...item, status, sortOrder: item.rankBy[uid] ?? 0 };
}

export function canRankItem(item: Pick<Item, 'acceptedUids' | 'legacy'>, uid: string): boolean {
  return !item.legacy && item.acceptedUids.includes(uid);
}

export function withMyRank<T extends Item>(item: T, uid: string): T {
  return { ...item, sortOrder: item.rankBy[uid] ?? 0 };
}

export function canManageItem(item: Pick<Item, 'createdBy'>, uid: string): boolean {
  return item.createdBy === uid;
}

export const LIST_LIMITS = { open: 500, closed: 300 } as const;

export function isCut(items: Pick<Item, 'visibility' | 'viewerUids'>[] | null, scope: 'mine' | 'team', uid: string, limit: number): boolean {
  if (!items || items.length < limit) return false;
  return items.filter((i) => (scope === 'team' ? i.visibility === 'team' : i.viewerUids.includes(uid))).length >= limit;
}

export type TeamView = { ownerUid: string; byUid: ReadonlyMap<string, unknown> };

export function isLeftBehind(item: Pick<Item, 'createdBy'>, byUid: ReadonlyMap<string, unknown>): boolean {
  return byUid.size > 0 && !byUid.has(item.createdBy);
}

export function canDeleteItem(item: Pick<Item, 'createdBy' | 'legacy'>, uid: string, team: TeamView): boolean {
  return canManageItem(item, uid) || (!item.legacy && team.ownerUid === uid && isLeftBehind(item, team.byUid));
}

export function canDeclineItem(item: Pick<Item, 'assigneeUids' | 'createdBy'>, uid: string): boolean {
  return item.createdBy !== uid && item.assigneeUids.includes(uid);
}

export function canSeeItem(item: Pick<Item, 'visibility' | 'viewerUids'>, uid: string): boolean {
  return item.visibility === 'team' || item.viewerUids.includes(uid);
}

export function declineFields(fields: ItemFields, createdBy: string, uid: string): ItemFields {
  const wasPic = fields.picUid === uid;
  const rest = fields.assigneeUids.filter((u) => u !== uid);
  const picUid = wasPic ? createdBy : fields.picUid;
  const assigneeUids = unique(wasPic ? [createdBy, ...rest] : rest.length ? rest : [createdBy]);
  const acceptedUids = acceptedAfter(assigneeUids, createdBy, fields.acceptedUids);
  return {
    ...fields,
    picUid,
    assigneeUids,
    doneUids: fields.doneUids.filter((u) => u !== uid && acceptedUids.includes(u)),
    declinedUids: unique([...fields.declinedUids, uid]),
    acceptedUids,
    rankBy: rankAfter(fields.rankBy, acceptedUids),
  };
}

export function validateText(text: string, max: number, emptyMessage: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return emptyMessage;
  if (trimmed.length > max) return `Keep it under ${max} characters.`;
  return null;
}

export function canAssignOthers(permission: Permission | undefined): boolean {
  return permission === 'owner' || permission === 'manager';
}

export function formatWhen(item: Pick<Item, 'type' | 'startAt' | 'endAt'>, timeZone: string, now: number): string {
  const day = dayLabel(item.startAt, timeZone, now);
  const time = formatIn(item.startAt, timeZone, 'h:mm a');
  if (item.type === 'task') return `Due ${day}, ${time}`;
  const end = item.endAt != null ? formatIn(item.endAt, timeZone, 'h:mm a') : null;
  return end ? `${day}, ${time} – ${end}` : `${day}, ${time}`;
}

export function dayLabel(ms: number, timeZone: string, now: number): string {
  const key = dateKey(ms, timeZone);
  if (key === dayKeyIn(now, timeZone)) return 'Today';
  if (key === dayKeyIn(now, timeZone, 1)) return 'Tomorrow';
  if (key === dayKeyIn(now, timeZone, -1)) return 'Yesterday';
  const sameYear = key.slice(0, 4) === dateKey(now, timeZone).slice(0, 4);
  return formatIn(ms, timeZone, sameYear ? 'EEE d MMM' : 'EEE d MMM yyyy');
}

export function formatDateLong(date: string): string {
  const parts = parseDate(date);
  if (!parts) return date;
  return format(new Date(parts[0], parts[1], parts[2]), 'EEEE d MMMM yyyy');
}

export function whatsappNumber(phone: string, countryCode = '60'): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8) return null;
  if (phone.trim().startsWith('+')) return digits;
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0')) return countryCode + digits.slice(1);
  return digits;
}

export function whatsappUrl(phone: string): string | null {
  const number = whatsappNumber(phone);
  return number ? `https://wa.me/${number}` : null;
}

export const COMMENTS_SHOWN = 100;
export const LATEST_COMMENT = 'latest';

export function itemLink(id: string, comment?: string | null) {
  return { pathname: '/item/[id]' as const, params: comment ? { id, comment } : { id } };
}

export function telUrl(phone: string): string | null {
  const cleaned = phone.trim().replace(/[^\d+]/g, '');
  return cleaned.replace(/\D/g, '').length >= 6 ? `tel:${cleaned}` : null;
}

export type ActivityAction = 'create' | 'edit' | 'status' | 'reassign' | 'delete' | 'reorder' | 'decline' | 'accept';

export type Mentionable = { uid: string; username: string; fullName: string };

export function mentionQuery(text: string): string | null {
  const match = /(?:^|\s)@([a-z0-9_]*)$/i.exec(text);
  return match ? match[1].toLowerCase() : null;
}

export function mentionSuggestions(text: string, people: Mentionable[], selfUid: string): Mentionable[] {
  const query = mentionQuery(text);
  if (query == null) return [];
  return people
    .filter((p) => p.uid !== selfUid)
    .filter((p) => p.username.toLowerCase().startsWith(query) || p.fullName.toLowerCase().includes(query))
    .slice(0, 6);
}

export function insertMention(text: string, username: string): string {
  return text.replace(/@([a-z0-9_]*)$/i, `@${username} `);
}

export function mentionedUids(text: string, people: Mentionable[], selfUid: string): string[] {
  const found = new Set(
    [...text.matchAll(/(?:^|[^a-z0-9_])@([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase()),
  );
  return people
    .filter((p) => p.uid !== selfUid && found.has(p.username.toLowerCase()))
    .map((p) => p.uid)
    .slice(0, ITEM_LIMITS.mentions);
}

export function describeChanges(
  before: ItemFields,
  after: ItemFields,
  nameOf: (uid: string) => string,
  timeZone: string,
): { action: ActivityAction; summary: string } {
  const parts: string[] = [];
  let action: ActivityAction = 'edit';
  const added = after.assigneeUids.filter((u) => !before.assigneeUids.includes(u) && u !== after.picUid);
  const removed = before.assigneeUids.filter((u) => !after.assigneeUids.includes(u) && u !== before.picUid);
  if (before.picUid !== after.picUid) {
    parts.push(`PIC ${nameOf(before.picUid)} → ${nameOf(after.picUid)}`);
    action = 'reassign';
  }
  if (added.length || removed.length) {
    if (added.length) parts.push(`added ${added.map(nameOf).join(', ')}`);
    if (removed.length) parts.push(`removed ${removed.map(nameOf).join(', ')}`);
    action = 'reassign';
  }
  if (before.visibility !== after.visibility) {
    parts.push(`visibility ${visibilityLabels[before.visibility]} → ${visibilityLabels[after.visibility]}`);
  }
  if (before.status !== after.status) {
    parts.push(`status ${statusLabels[before.status]} → ${statusLabels[after.status]}`);
    if (action === 'edit') action = 'status';
  }
  if (before.title !== after.title) parts.push(`title "${before.title}" → "${after.title}"`);
  if (before.priority !== after.priority) {
    parts.push(`priority ${priorityLabels[before.priority]} → ${priorityLabels[after.priority]}`);
  }
  if (before.startAt !== after.startAt || before.endAt !== after.endAt) {
    const fmt = (ms: number) => formatIn(ms, timeZone, 'd MMM h:mm a');
    parts.push(`time ${fmt(before.startAt)} → ${fmt(after.startAt)}`);
  }
  if (before.type !== after.type) parts.push(`type ${typeLabels[before.type]} → ${typeLabels[after.type]}`);
  const detailKeys = ['notes', 'clientId', 'clientName', 'clientPhone', 'location'] as const;
  if (detailKeys.some((k) => before[k] !== after[k])) parts.push('details updated');
  if (parts.length > 1 && action === 'status') action = 'edit';
  const summary = parts.length ? capitalise(parts.join('; ')) : 'No changes';
  return { action, summary: summary.slice(0, 300) };
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function hasChanges(before: ItemFields, after: ItemFields): boolean {
  return (Object.keys(after) as (keyof ItemFields)[]).some((key) => {
    if (['sortOrder', 'declinedUids', 'acceptedUids', 'rankBy', 'doneUids'].includes(key)) return false;
    const a = before[key];
    const b = after[key];
    return Array.isArray(a) && Array.isArray(b) ? a.join() !== b.join() : a !== b;
  });
}

export function itemFieldsOf(item: Item): ItemFields {
  return {
    type: item.type,
    title: item.title,
    notes: item.notes,
    priority: item.priority,
    status: item.status,
    startAt: item.startAt,
    endAt: item.endAt,
    picUid: item.picUid,
    assigneeUids: item.assigneeUids,
    visibility: item.visibility,
    viewerUids: item.viewerUids,
    declinedUids: item.declinedUids,
    acceptedUids: item.acceptedUids,
    doneUids: item.doneUids,
    rankBy: item.rankBy,
    clientId: item.clientId,
    clientName: item.clientName,
    clientPhone: item.clientPhone,
    location: item.location,
    sortOrder: item.sortOrder,
  };
}
