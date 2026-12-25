import {
  ITEM_LIMITS,
  ITEM_TYPES,
  LATEST_COMMENT,
  PRIORITIES,
  REMINDER_OFFSETS,
  STATUSES,
  VISIBILITIES,
  type Item,
  type ItemStatus,
  type ItemType,
  type Priority,
  type ReminderOffset,
  type Visibility,
} from './logic';
import { normaliseSortOrder, RANK_BASE } from './ranking';

export const ITEM_SCHEMA_VERSION = 4;
export const ACTIVITY_SCHEMA_VERSION = 2;
export const COMMENT_SCHEMA_VERSION = 2;
export const REMINDER_SCHEMA_VERSION = 1;
export const NOTICE_SCHEMA_VERSION = 1;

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
  const createdBy = text(data.createdBy);
  if (!title || !createdBy) return null;
  const legacy = data.schemaVersion === 1;
  const legacyAssignee = text(data.assigneeUid);
  const assigneeUids = legacy ? (legacyAssignee ? [legacyAssignee] : []) : strings(data.assigneeUids);
  if (assigneeUids.length === 0) return null;
  const visibility: Visibility = !legacy && oneOf<Visibility>(VISIBILITIES, data.visibility) ? data.visibility : 'team';
  const current = data.schemaVersion === 4;
  const extra = !current && !legacy && visibility !== 'private' ? strings(data.attendeeUids) : [];
  const viewerUids = legacy
    ? [...new Set([createdBy, ...assigneeUids])]
    : [...new Set([...strings(data.viewerUids), ...extra])];
  const assignees = [...new Set([...assigneeUids, ...extra])].slice(0, ITEM_LIMITS.assignees);
  const storedPic = text(data.picUid);
  const picUid = storedPic && assignees.includes(storedPic) ? storedPic : assignees[0];
  const stored = Array.isArray(data.acceptedUids) ? strings(data.acceptedUids).filter((u) => assignees.includes(u)) : [];
  const acceptedUids = assignees.includes(createdBy) ? [...new Set([createdBy, ...stored])] : stored;
  return {
    id,
    type: data.type,
    title,
    notes: typeof data.notes === 'string' ? data.notes : '',
    priority: oneOf<Priority>(PRIORITIES, data.priority) ? data.priority : 'medium',
    status: oneOf<ItemStatus>(STATUSES, data.status) ? data.status : 'todo',
    startAt,
    endAt: millis(data.endAt),
    picUid,
    assigneeUids: assignees,
    visibility,
    viewerUids: viewerUids.slice(0, ITEM_LIMITS.viewers),
    declinedUids: legacy ? [] : strings(data.declinedUids),
    acceptedUids,
    doneUids: current ? strings(data.doneUids).filter((u) => acceptedUids.includes(u)) : [],
    rankBy: ranks(data.rankBy, acceptedUids),
    createdBy,
    clientId: text(data.clientId),
    clientName: text(data.clientName),
    clientPhone: text(data.clientPhone),
    location: text(data.location),
    sortOrder: normaliseSortOrder(data.sortOrder),
    demo: data.demo === true,
    legacy,
    schemaVersion: typeof data.schemaVersion === 'number' ? data.schemaVersion : 1,
  };
}

function ranks(value: unknown, acceptedUids: string[]): Record<string, number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] =>
        acceptedUids.includes(entry[0]) && typeof entry[1] === 'number' && Number.isFinite(entry[1]) && entry[1] >= RANK_BASE,
    ),
  );
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v.length > 0) : [];
}

export type CommentKind = 'comment' | 'decline';

export type ItemComment = {
  id: string;
  authorUid: string;
  text: string;
  kind: CommentKind;
  mentions: string[];
  edited: boolean;
  deleted: boolean;
  createdAt: number | null;
  editedAt: number | null;
};

export function parseComment(id: string, data: Data): ItemComment | null {
  if (!data) return null;
  const authorUid = text(data.authorUid);
  const deleted = data.deleted === true;
  const body = deleted ? '' : text(data.text);
  if (!authorUid || body == null) return null;
  return {
    id,
    authorUid,
    text: body,
    kind: data.kind === 'decline' ? 'decline' : 'comment',
    mentions: strings(data.mentions),
    edited: data.edited === true,
    deleted,
    createdAt: millis(data.createdAt),
    editedAt: millis(data.editedAt),
  };
}

export const NOTICE_KINDS = ['assigned', 'accepted', 'declined', 'comment', 'rescheduled', 'mention'] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

export type Notice = {
  id: string;
  kind: NoticeKind;
  fromUid: string;
  itemId: string;
  itemTitle: string;
  commentId: string | null;
  text: string;
  read: boolean;
  createdAt: number | null;
};

const NOTICE_SEPARATOR = '~';
const COMMENT_NOTICES: readonly NoticeKind[] = ['comment', 'mention', 'declined'];

export function noticeDocId(newestFirstId: string, commentId?: string): string {
  return commentId ? `${newestFirstId}${NOTICE_SEPARATOR}${commentId}` : newestFirstId;
}

function commentOfNotice(id: string, kind: NoticeKind): string | null {
  if (!COMMENT_NOTICES.includes(kind)) return null;
  const [first, second] = id.split(NOTICE_SEPARATOR);
  if (!second) return LATEST_COMMENT;
  return first.startsWith('-') ? second : first;
}

export function parseNotice(id: string, data: Data): Notice | null {
  if (!data) return null;
  const fromUid = text(data.fromUid);
  const itemId = text(data.itemId);
  if (!fromUid || !itemId || !oneOf<NoticeKind>(NOTICE_KINDS, data.kind)) return null;
  return {
    id,
    kind: data.kind,
    fromUid,
    itemId,
    itemTitle: typeof data.itemTitle === 'string' ? data.itemTitle : '',
    commentId: commentOfNotice(id, data.kind),
    text: typeof data.text === 'string' ? data.text : '',
    read: data.read === true,
    createdAt: millis(data.createdAt),
  };
}

export function parseReminderOffsets(data: Data): ReminderOffset[] {
  const list = data && Array.isArray(data.offsets) ? (data.offsets as unknown[]) : [];
  return REMINDER_OFFSETS.filter((o) => list.includes(o));
}
