import {
  ITEM_LIMITS,
  ITEM_TYPES,
  PRIORITIES,
  REMINDER_OFFSETS,
  STATUSES,
  type Item,
  type ItemStatus,
  type ItemType,
  type Priority,
  type ReminderOffset,
} from './logic';

export const ITEM_SCHEMA_VERSION = 1;
export const ACTIVITY_SCHEMA_VERSION = 1;

type Data = Record<string, unknown> | undefined;

function millis(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') {
    const ms = value.toMillis();
    return typeof ms === 'number' ? ms : null;
  }
  return null;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function oneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

export function parseItem(id: string, data: Data): Item | null {
  if (!data) return null;
  const startAt = millis(data.startAt);
  if (!oneOf<ItemType>(ITEM_TYPES, data.type) || startAt == null) return null;
  const title = text(data.title);
  const assigneeUid = text(data.assigneeUid);
  const createdBy = text(data.createdBy);
  if (!title || !assigneeUid || !createdBy) return null;
  const attendees = Array.isArray(data.attendeeUids) ? data.attendeeUids.filter((v): v is string => typeof v === 'string') : [];
  const offsets = Array.isArray(data.reminderOffsets)
    ? REMINDER_OFFSETS.filter((o): o is ReminderOffset => (data.reminderOffsets as unknown[]).includes(o))
    : [];
  return {
    id,
    type: data.type,
    title,
    notes: typeof data.notes === 'string' ? data.notes : '',
    priority: oneOf<Priority>(PRIORITIES, data.priority) ? data.priority : 'medium',
    status: oneOf<ItemStatus>(STATUSES, data.status) ? data.status : 'todo',
    startAt,
    endAt: millis(data.endAt),
    assigneeUid,
    createdBy,
    attendeeUids: attendees.slice(0, ITEM_LIMITS.attendees),
    clientName: text(data.clientName),
    clientPhone: text(data.clientPhone),
    location: text(data.location),
    reminderOffsets: offsets,
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 0,
    demo: data.demo === true,
  };
}
