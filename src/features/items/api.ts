import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type QueryConstraint,
  type QuerySnapshot,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore';

import { loadNotifyRecords, pushNotices } from '@/features/notifications/api';
import { commentRecipients, type NotifyTopic, type Outgoing } from '@/features/notifications/logic';
import { ACTIVITY, COMMENTS, DELETED_ITEMS, ITEMS, NOTICES, ORGS, REMINDERS, USERS } from '@/lib/collections';
import { changedFields, mergeDraft } from '@/lib/changes';
import { getFirebase } from '@/lib/firebase';
import { listenToDoc } from '@/lib/listenToDoc';
import { listenToList } from '@/lib/listenToList';
import { newestFirstId } from '@/lib/newestFirst';

import {
  assignedText,
  COMMENTS_SHOWN,
  declineFields,
  involvedUids,
  isInvolved,
  itemFieldsOf,
  LIST_LIMITS,
  rescheduleText,
  OPEN_STATUSES,
  STATUSES,
  typeLabels,
  type ActivityAction,
  type Item,
  type ItemFields,
  type ReminderOffset,
} from './logic';
import {
  ACTIVITY_SCHEMA_VERSION,
  COMMENT_SCHEMA_VERSION,
  ITEM_SCHEMA_VERSION,
  noticeDocId,
  NOTICE_SCHEMA_VERSION,
  parseComment,
  parseItem,
  parseNotice,
  parseReminderOffsets,
  REMINDER_SCHEMA_VERSION,
  type ItemComment,
  type Notice,
  type NoticeKind,
} from './model';

export type MyRank = { item: Item; value: number | null };

const LEGACY_LIMIT = 300;
const MONTH_LIMIT = 1000;
const NOTICE_LIMIT = 30;
const LINKED = [
  ['startAt', 'endAt'],
  ['picUid', 'assigneeUids', 'viewerUids', 'visibility'],
  ['clientId', 'clientName', 'clientPhone'],
] as const;
const REMINDER_LIMIT = 500;
const TIDY_BATCH = 100;
const TIDY_AFTER_MS = 90 * 86_400_000;
const NOTICE_HISTORY_LIMIT = 60;
const NOTICE_FANOUT = 50;
const CLOSED_STATUSES = STATUSES.filter((s) => !OPEN_STATUSES.includes(s));

function db() {
  return getFirebase().db;
}

function toFirestore({ clientId, ...fields }: ItemFields, clear = false) {
  return {
    ...fields,
    ...(clientId || clear ? { clientId } : {}),
    startAt: Timestamp.fromMillis(fields.startAt),
    endAt: fields.endAt != null ? Timestamp.fromMillis(fields.endAt) : null,
  };
}

function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((v) => b.includes(v));
}

function isCurrent(item: Pick<Item, 'schemaVersion'>): boolean {
  return item.schemaVersion >= ITEM_SCHEMA_VERSION;
}

function addActivity(
  batch: WriteBatch,
  orgId: string,
  entry: {
    actorUid: string;
    action: ActivityAction;
    itemId: string;
    fields: Pick<ItemFields, 'type' | 'title' | 'assigneeUids' | 'visibility' | 'viewerUids'>;
    summary: string;
  },
) {
  batch.set(doc(collection(db(), ORGS, orgId, ACTIVITY), newestFirstId()), {
    actorUid: entry.actorUid,
    action: entry.action,
    itemId: entry.itemId,
    itemType: entry.fields.type,
    itemTitle: entry.fields.title,
    assigneeUids: entry.fields.assigneeUids,
    visibility: entry.fields.visibility,
    viewerUids: entry.fields.viewerUids,
    summary: entry.summary.slice(0, 300),
    createdAt: serverTimestamp(),
    schemaVersion: ACTIVITY_SCHEMA_VERSION,
  });
}

function addNotices(
  batch: WriteBatch,
  orgId: string,
  notice: { kind: NoticeKind; topic: NotifyTopic; fromUid: string; toUids: string[]; itemId: string; itemTitle: string; text: string; commentId?: string },
): Outgoing[] {
  const recipients = [...new Set(notice.toUids)].filter((u) => u !== notice.fromUid).slice(0, NOTICE_FANOUT);
  const notices = collection(db(), ORGS, orgId, NOTICES);
  for (const toUid of recipients) {
    batch.set(doc(notices, noticeDocId(newestFirstId(), notice.commentId)), {
      kind: notice.kind,
      toUid,
      fromUid: notice.fromUid,
      itemId: notice.itemId,
      itemTitle: notice.itemTitle,
      text: notice.text.slice(0, 300),
      read: false,
      createdAt: serverTimestamp(),
      schemaVersion: NOTICE_SCHEMA_VERSION,
    });
  }
  const { kind, topic, itemId, itemTitle, text, commentId } = notice;
  return recipients.map((toUid) => ({ kind, topic, toUid, itemId, itemTitle, text, commentId }));
}

async function commitAndPush(batch: WriteBatch, orgId: string, outgoing: Outgoing[]): Promise<void> {
  await batch.commit();
  pushNotices(orgId, outgoing).catch(() => undefined);
}

function parseList(docs: { id: string; data: () => Record<string, unknown> }[]): Item[] {
  return docs.map((d) => parseItem(d.id, d.data())).filter((item): item is Item => item !== null);
}

type TimeRange = { start: number; end: number };

function inRange(range: TimeRange): QueryConstraint[] {
  return [where('startAt', '>=', Timestamp.fromMillis(range.start)), where('startAt', '<', Timestamp.fromMillis(range.end)), limit(MONTH_LIMIT)];
}

function listenMerged(
  orgId: string,
  uid: string,
  statuses: readonly string[],
  onChange: (items: Item[]) => void,
  onError: (error: unknown) => void,
  serverFirst = false,
  range: TimeRange | null = null,
): Unsubscribe {
  const base = collection(db(), ORGS, orgId, ITEMS);
  const status = where('status', 'in', [...statuses]);
  const most = limit(statuses === OPEN_STATUSES ? LIST_LIMITS.open : LIST_LIMITS.closed);
  const parts: QueryConstraint[][] = [
    [where('visibility', '==', 'team'), status, ...(range ? inRange(range) : [most])],
    [where('viewerUids', 'array-contains', uid), status, most],
  ];
  const results: (Item[] | null)[] = parts.map(() => null);
  const emit = () => {
    if (results.some((r) => r === null)) return;
    const byId = new Map<string, Item>();
    for (const list of results) for (const item of list ?? []) byId.set(item.id, item);
    onChange([...byId.values()]);
  };
  const keep = (index: number) => (snap: QuerySnapshot) => {
    results[index] = parseList(snap.docs);
    emit();
  };
  if (!serverFirst) {
    const lists = parts.map((constraints, index) => listenToList(query(base, ...constraints), keep(index), onError));
    return () => lists.forEach((stop) => stop());
  }
  const usable = parts.map(() => false);
  const stops = parts.map((constraints, index) =>
    onSnapshot(
      query(base, ...constraints),
      { includeMetadataChanges: true },
      (snap) => {
        if (!snap.metadata.fromCache) usable[index] = true;
        if (!usable[index]) return;
        keep(index)(snap);
      },
      onError,
    ),
  );
  return () => stops.forEach((stop) => stop());
}

export function listenToOpenItems(
  orgId: string,
  uid: string,
  onChange: (items: Item[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return listenMerged(orgId, uid, OPEN_STATUSES, onChange, onError);
}

export function listenToSyncedOpenItems(
  orgId: string,
  uid: string,
  onChange: (items: Item[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return listenMerged(orgId, uid, OPEN_STATUSES, onChange, onError, true);
}

export function listenToClosedItems(
  orgId: string,
  uid: string,
  onChange: (items: Item[]) => void,
  onError: (error: unknown) => void,
  range: TimeRange | null = null,
): Unsubscribe {
  return listenMerged(orgId, uid, CLOSED_STATUSES, onChange, onError, false, range);
}

export function listenToDoneTeamItems(
  orgId: string,
  range: TimeRange,
  onChange: (items: Item[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return listenToList(
    query(
      collection(db(), ORGS, orgId, ITEMS),
      where('visibility', '==', 'team'),
      where('status', '==', 'done'),
      ...inRange(range),
    ),
    (snap) => onChange(parseList(snap.docs)),
    onError,
  );
}

export function listenToItem(
  orgId: string,
  itemId: string,
  onChange: (item: Item | null, fromCache: boolean) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return listenToDoc(
    doc(db(), ORGS, orgId, ITEMS, itemId),
    (snap) => onChange(snap.exists() ? parseItem(snap.id, snap.data()) : null, snap.metadata.fromCache),
    onError,
  );
}

const upgradedOrgs = new Set<string>();

export async function upgradeLegacyItems(orgId: string, uid: string): Promise<number> {
  const key = `${orgId}:${uid}`;
  if (upgradedOrgs.has(key)) return 0;
  upgradedOrgs.add(key);
  const snap = await getDocs(query(collection(db(), ORGS, orgId, ITEMS), where('schemaVersion', '==', 1), limit(LEGACY_LIMIT)));
  const mine = snap.docs.filter((d) => {
    const data = d.data();
    return data.createdBy === uid || data.assigneeUid === uid;
  });
  if (mine.length === 0) return 0;
  const batch = writeBatch(db());
  let count = 0;
  for (const d of mine) {
    const item = parseItem(d.id, d.data());
    if (!item) continue;
    const data = d.data();
    batch.set(d.ref, {
      ...toFirestore(itemFieldsOf(item)),
      createdBy: item.createdBy,
      createdAt: data.createdAt,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
      schemaVersion: ITEM_SCHEMA_VERSION,
      ...(data.demo === true ? { demo: true } : {}),
    });
    count += 1;
  }
  await batch.commit();
  return count;
}

function upgradePatch(item: Item, actorUid: string) {
  return {
    picUid: item.picUid,
    assigneeUids: item.assigneeUids,
    viewerUids: item.viewerUids,
    acceptedUids: item.acceptedUids,
    doneUids: [],
    ...(item.schemaVersion < 3 ? { rankBy: {} } : {}),
    attendeeUids: deleteField(),
    reminderOffsets: deleteField(),
    schemaVersion: ITEM_SCHEMA_VERSION,
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  };
}

export function needsUpgrade(item: Item, uid: string): boolean {
  return !item.legacy && !isCurrent(item) && isInvolved(item, uid);
}

const upgradeTried = new Set<string>();

export async function upgradeItems(orgId: string, items: Item[], uid: string): Promise<number> {
  const due = items.filter((item) => needsUpgrade(item, uid) && !upgradeTried.has(item.id)).slice(0, 100);
  if (due.length === 0) return 0;
  due.forEach((item) => upgradeTried.add(item.id));
  const batch = writeBatch(db());
  for (const item of due) batch.update(doc(db(), ORGS, orgId, ITEMS, item.id), upgradePatch(item, uid));
  await batch.commit();
  return due.length;
}

async function withFreshItem(orgId: string, item: Item, work: (item: Item) => Promise<void>): Promise<void> {
  try {
    await work(item);
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code !== 'permission-denied') throw error;
    const snap = await getDoc(doc(db(), ORGS, orgId, ITEMS, item.id)).catch(() => null);
    const fresh = snap?.exists() ? parseItem(snap.id, snap.data()) : null;
    if (!fresh || (fresh.visibility === item.visibility && sameSet(fresh.viewerUids, item.viewerUids) && sameSet(fresh.acceptedUids, item.acceptedUids))) throw error;
    await work(fresh);
  }
}

async function ensureCurrent(orgId: string, item: Item, uid: string): Promise<void> {
  if (isCurrent(item) || item.legacy) return;
  const batch = writeBatch(db());
  batch.update(doc(db(), ORGS, orgId, ITEMS, item.id), upgradePatch(item, uid));
  await batch.commit();
}

export async function createItem(orgId: string, fields: ItemFields, actorUid: string): Promise<string> {
  const ref = doc(db(), ORGS, orgId, ITEMS, newestFirstId());
  const batch = writeBatch(db());
  batch.set(ref, {
    ...toFirestore(fields),
    createdBy: actorUid,
    updatedBy: actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    schemaVersion: ITEM_SCHEMA_VERSION,
  });
  addActivity(batch, orgId, {
    actorUid,
    action: 'create',
    itemId: ref.id,
    fields,
    summary: `Created ${typeLabels[fields.type].toLowerCase()}`,
  });
  await commitAndPush(batch, orgId, addAssignedNotices(batch, orgId, fields, ref.id, actorUid, fields.assigneeUids));
  return ref.id;
}

function addAssignedNotices(
  batch: WriteBatch,
  orgId: string,
  fields: ItemFields,
  itemId: string,
  fromUid: string,
  toUids: string[],
): Outgoing[] {
  const pic = toUids.filter((u) => u === fields.picUid);
  const others = toUids.filter((u) => u !== fields.picUid);
  const toPic = addNotices(batch, orgId, {
    kind: 'assigned',
    topic: 'assignment',
    fromUid,
    toUids: pic,
    itemId,
    itemTitle: fields.title,
    text: assignedText(fields.type, true),
  });
  const toOthers = addNotices(batch, orgId, {
    kind: 'assigned',
    topic: 'assignment',
    fromUid,
    toUids: others,
    itemId,
    itemTitle: fields.title,
    text: assignedText(fields.type, false),
  });
  return [...toPic, ...toOthers];
}

export async function updateItem(
  orgId: string,
  before: Item,
  fields: ItemFields,
  actorUid: string,
  change: { action: ActivityAction; summary: string },
  timeZone?: string,
): Promise<void> {
  const mine = itemFieldsOf(before);
  await withFreshItem(orgId, before, (item) =>
    saveItem(orgId, item, item === before ? fields : mergeDraft(mine, fields, itemFieldsOf(item), LINKED), actorUid, change, timeZone),
  );
}

async function saveItem(
  orgId: string,
  before: Item,
  fields: ItemFields,
  actorUid: string,
  change: { action: ActivityAction; summary: string },
  timeZone?: string,
): Promise<void> {
  await ensureCurrent(orgId, before, actorUid);
  const batch = writeBatch(db());
  const { acceptedUids, rankBy, doneUids, ...all } = toFirestore(fields, before.clientId != null);
  const rest = isCurrent(before) ? changedFields<Partial<typeof all>>(toFirestore(itemFieldsOf(before), before.clientId != null), all, LINKED) : all;
  const peopleChanged = !sameSet(fields.assigneeUids, before.assigneeUids);
  batch.update(doc(db(), ORGS, orgId, ITEMS, before.id), {
    ...rest,
    ...(peopleChanged ? { acceptedUids, rankBy, doneUids } : {}),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
    schemaVersion: ITEM_SCHEMA_VERSION,
  });
  addActivity(batch, orgId, { actorUid, action: change.action, itemId: before.id, fields, summary: change.summary });
  const added = fields.assigneeUids.filter((u) => !before.assigneeUids.includes(u) || (u === fields.picUid && u !== before.picUid));
  const outgoing = addAssignedNotices(batch, orgId, fields, before.id, actorUid, added);
  const moved = timeZone ? rescheduleText(before, fields, timeZone) : null;
  if (moved) {
    outgoing.push(
      ...addNotices(batch, orgId, {
        kind: 'rescheduled',
        topic: 'timeChange',
        fromUid: actorUid,
        toUids: [before.createdBy, ...fields.assigneeUids].filter((u) => !added.includes(u)),
        itemId: before.id,
        itemTitle: fields.title,
        text: moved,
      }),
    );
  }
  await commitAndPush(batch, orgId, outgoing);
}

export async function acceptItem(orgId: string, item: Item, actorUid: string): Promise<void> {
  await withFreshItem(orgId, item, (current) => saveAccept(orgId, current, actorUid));
}

async function saveAccept(orgId: string, item: Item, actorUid: string): Promise<void> {
  await ensureCurrent(orgId, item, actorUid);
  const batch = writeBatch(db());
  const fields = { ...itemFieldsOf(item), acceptedUids: [...item.acceptedUids, actorUid] };
  batch.update(doc(db(), ORGS, orgId, ITEMS, item.id), {
    acceptedUids: arrayUnion(actorUid),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  });
  addActivity(batch, orgId, { actorUid, action: 'accept', itemId: item.id, fields, summary: 'Accepted the assignment' });
  const outgoing = addNotices(batch, orgId, {
    kind: 'accepted',
    topic: 'answer',
    fromUid: actorUid,
    toUids: [item.createdBy, item.picUid],
    itemId: item.id,
    itemTitle: item.title,
    text: `Accepted your ${typeLabels[item.type].toLowerCase()}`,
  });
  await commitAndPush(batch, orgId, outgoing);
}

export async function setMyRanks(orgId: string, ranks: MyRank[], actorUid: string, summary: string): Promise<void> {
  if (ranks.length === 0) return;
  await withFreshItem(orgId, ranks[0].item, (item) => saveMyRanks(orgId, [{ ...ranks[0], item }, ...ranks.slice(1)], actorUid, summary));
}

async function saveMyRanks(orgId: string, ranks: MyRank[], actorUid: string, summary: string): Promise<void> {
  const [{ item }] = ranks;
  for (const rank of ranks) await ensureCurrent(orgId, rank.item, actorUid);
  const batch = writeBatch(db());
  for (const rank of ranks) {
    batch.update(doc(db(), ORGS, orgId, ITEMS, rank.item.id), {
      [`rankBy.${actorUid}`]: rank.value ?? deleteField(),
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
  }
  addActivity(batch, orgId, { actorUid, action: 'reorder', itemId: item.id, fields: item, summary });
  await batch.commit();
}

export async function setMyDone(orgId: string, item: Item, actorUid: string, done: boolean): Promise<void> {
  await withFreshItem(orgId, item, (current) => saveMyDone(orgId, current, actorUid, done));
}

async function saveMyDone(orgId: string, item: Item, actorUid: string, done: boolean): Promise<void> {
  await ensureCurrent(orgId, item, actorUid);
  const batch = writeBatch(db());
  batch.update(doc(db(), ORGS, orgId, ITEMS, item.id), {
    doneUids: done ? arrayUnion(actorUid) : arrayRemove(actorUid),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  });
  addActivity(batch, orgId, {
    actorUid,
    action: 'status',
    itemId: item.id,
    fields: item,
    summary: done ? 'Ticked their part done' : 'Unticked their part',
  });
  await batch.commit();
}

export async function declineItem(orgId: string, item: Item, actorUid: string, reason: string): Promise<void> {
  await ensureCurrent(orgId, item, actorUid);
  const after = declineFields(itemFieldsOf(item), item.createdBy, actorUid);
  const text = reason.trim();
  const batch = writeBatch(db());
  const itemRef = doc(db(), ORGS, orgId, ITEMS, item.id);
  batch.update(itemRef, {
    picUid: after.picUid,
    assigneeUids: after.assigneeUids,
    declinedUids: after.declinedUids,
    acceptedUids: after.acceptedUids,
    doneUids: after.doneUids,
    [`rankBy.${actorUid}`]: deleteField(),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  });
  addActivity(batch, orgId, { actorUid, action: 'decline', itemId: item.id, fields: after, summary: `Declined: ${text}` });
  const commentRef = doc(collection(itemRef, COMMENTS));
  batch.set(commentRef, {
    authorUid: actorUid,
    text,
    kind: 'decline',
    mentions: [],
    edited: false,
    deleted: false,
    createdAt: serverTimestamp(),
    editedAt: null,
    schemaVersion: COMMENT_SCHEMA_VERSION,
  });
  const outgoing = addNotices(batch, orgId, {
    kind: 'declined',
    topic: 'answer',
    fromUid: actorUid,
    toUids: [item.createdBy],
    itemId: item.id,
    itemTitle: item.title,
    text,
    commentId: commentRef.id,
  });
  await commitAndPush(batch, orgId, outgoing);
}

export async function addComment(
  orgId: string,
  item: Item,
  actorUid: string,
  text: string,
  mentions: string[] = [],
  answers: string[] = [],
): Promise<void> {
  await ensureCurrent(orgId, item, actorUid);
  const body = text.trim();
  const involved = involvedUids(item);
  const records = await loadNotifyRecords(
    orgId,
    involved.filter((u) => u !== actorUid),
  );
  const to = commentRecipients(involved, actorUid, mentions, answers, (u) => records.get(u)?.settings.comments ?? 'all');
  const batch = writeBatch(db());
  const commentRef = doc(collection(db(), ORGS, orgId, ITEMS, item.id, COMMENTS));
  batch.set(commentRef, {
    authorUid: actorUid,
    text: body,
    kind: 'comment',
    mentions,
    edited: false,
    deleted: false,
    createdAt: serverTimestamp(),
    editedAt: null,
    schemaVersion: COMMENT_SCHEMA_VERSION,
  });
  const notice = { fromUid: actorUid, itemId: item.id, itemTitle: item.title, text: body, commentId: commentRef.id };
  await commitAndPush(batch, orgId, [
    ...addNotices(batch, orgId, { ...notice, kind: 'mention', topic: 'mention', toUids: mentions }),
    ...addNotices(batch, orgId, { ...notice, kind: 'comment', topic: 'answer', toUids: to.answers }),
    ...addNotices(batch, orgId, { ...notice, kind: 'comment', topic: 'comment', toUids: to.comments }),
  ]);
}

export async function editComment(
  orgId: string,
  item: Item,
  comment: ItemComment,
  actorUid: string,
  text: string,
  mentions: string[],
): Promise<void> {
  const body = text.trim();
  const batch = writeBatch(db());
  batch.update(doc(db(), ORGS, orgId, ITEMS, item.id, COMMENTS, comment.id), {
    text: body,
    mentions,
    edited: true,
    deleted: false,
    editedAt: serverTimestamp(),
    schemaVersion: COMMENT_SCHEMA_VERSION,
  });
  const outgoing = addNotices(batch, orgId, {
    kind: 'mention',
    topic: 'mention',
    fromUid: actorUid,
    toUids: mentions.filter((u) => !comment.mentions.includes(u)),
    itemId: item.id,
    itemTitle: item.title,
    text: body,
    commentId: comment.id,
  });
  await commitAndPush(batch, orgId, outgoing);
}

export async function deleteComment(orgId: string, itemId: string, comment: ItemComment): Promise<void> {
  const batch = writeBatch(db());
  batch.update(doc(db(), ORGS, orgId, ITEMS, itemId, COMMENTS, comment.id), {
    text: '',
    mentions: [],
    edited: comment.edited,
    deleted: true,
    editedAt: serverTimestamp(),
    schemaVersion: COMMENT_SCHEMA_VERSION,
  });
  await batch.commit();
}

export function listenToMyReminders(
  uid: string,
  itemId: string,
  onChange: (offsets: ReminderOffset[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db(), USERS, uid, REMINDERS, itemId),
    (snap) => onChange(parseReminderOffsets(snap.exists() ? snap.data() : undefined)),
    onError,
  );
}

export function listenToAllMyReminders(
  uid: string,
  orgId: string,
  onChange: (offsets: Map<string, ReminderOffset[]>) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  let usable = false;
  return onSnapshot(
    query(collection(db(), USERS, uid, REMINDERS), orderBy('updatedAt', 'desc'), limit(REMINDER_LIMIT)),
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.metadata.fromCache) usable = true;
      if (!usable) return;
      onChange(
        new Map(snap.docs.filter((d) => d.data().orgId === orgId).map((d) => [d.id, parseReminderOffsets(d.data())])),
      );
    },
    onError,
  );
}

export async function tidyReminders(uid: string, orgId: string, openIds: ReadonlySet<string>): Promise<void> {
  const before = Timestamp.fromMillis(Date.now() - TIDY_AFTER_MS);
  const snap = await getDocs(
    query(collection(db(), USERS, uid, REMINDERS), where('updatedAt', '<', before), orderBy('updatedAt', 'asc'), limit(TIDY_BATCH)),
  );
  const old = snap.docs.filter((d) => d.data().orgId === orgId && !openIds.has(d.id));
  if (old.length === 0) return;
  const batch = writeBatch(db());
  for (const d of old) batch.delete(d.ref);
  await batch.commit();
}

export async function setMyReminders(uid: string, orgId: string, itemId: string, offsets: ReminderOffset[]): Promise<void> {
  const ref = doc(db(), USERS, uid, REMINDERS, itemId);
  if (offsets.length === 0) {
    await deleteDoc(ref);
    return;
  }
  await setDoc(ref, { orgId, offsets, updatedAt: serverTimestamp(), schemaVersion: REMINDER_SCHEMA_VERSION });
}

export function listenToComments(
  orgId: string,
  itemId: string,
  onChange: (comments: ItemComment[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db(), ORGS, orgId, ITEMS, itemId, COMMENTS), orderBy('createdAt', 'asc'), limitToLast(COMMENTS_SHOWN)),
    (snap) => onChange(snap.docs.map((d) => parseComment(d.id, d.data())).filter((c): c is ItemComment => c !== null)),
    onError,
  );
}

export function listenToMyNotices(
  orgId: string,
  uid: string,
  onChange: (notices: Notice[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db(), ORGS, orgId, NOTICES), where('toUid', '==', uid), where('read', '==', false), limit(NOTICE_LIMIT)),
    (snap) =>
      onChange(
        snap.docs
          .map((d) => parseNotice(d.id, d.data()))
          .filter((n): n is Notice => n !== null)
          .sort((a, b) => (b.createdAt ?? Infinity) - (a.createdAt ?? Infinity)),
      ),
    onError,
  );
}

export function listenToAllMyNotices(
  orgId: string,
  uid: string,
  onChange: (notices: Notice[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db(), ORGS, orgId, NOTICES), where('toUid', '==', uid), limit(NOTICE_HISTORY_LIMIT)),
    (snap) =>
      onChange(
        snap.docs
          .map((d) => parseNotice(d.id, d.data()))
          .filter((n): n is Notice => n !== null)
          .sort((a, b) => (b.createdAt ?? Infinity) - (a.createdAt ?? Infinity)),
      ),
    onError,
  );
}

export function keepItemNoticesRead(
  orgId: string,
  uid: string,
  itemId: string,
  onNewComments: (commentIds: string[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db(), ORGS, orgId, NOTICES),
      where('toUid', '==', uid),
      where('itemId', '==', itemId),
      where('read', '==', false),
      limit(NOTICE_HISTORY_LIMIT),
    ),
    (snap) => {
      const fresh = snap.docs
        .map((d) => parseNotice(d.id, d.data()))
        .filter((n): n is Notice => n !== null)
        .sort((a, b) => (a.createdAt ?? Infinity) - (b.createdAt ?? Infinity))
        .flatMap((n) => (n.commentId ? [n.commentId] : []));
      if (fresh.length > 0) onNewComments(fresh);
      markNoticesRead(
        orgId,
        snap.docs.map((d) => d.id),
      ).catch(() => undefined);
    },
    () => undefined,
  );
}

export async function deleteNotices(orgId: string, ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += 400) {
    const batch = writeBatch(db());
    for (const id of ids.slice(i, i + 400)) batch.delete(doc(db(), ORGS, orgId, NOTICES, id));
    await batch.commit();
  }
}

export async function markNoticesRead(orgId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const batch = writeBatch(db());
  for (const id of ids) batch.update(doc(db(), ORGS, orgId, NOTICES, id), { read: true });
  await batch.commit();
}

export async function loadItem(orgId: string, id: string): Promise<Item | null> {
  const snap = await getDoc(doc(db(), ORGS, orgId, ITEMS, id));
  return snap.exists() ? parseItem(snap.id, snap.data()) : null;
}

export async function deleteItem(orgId: string, item: Item, actorUid: string): Promise<void> {
  const batch = writeBatch(db());
  batch.delete(doc(db(), ORGS, orgId, ITEMS, item.id));
  batch.set(doc(db(), ORGS, orgId, DELETED_ITEMS, item.id), { deletedBy: actorUid, deletedAt: serverTimestamp() });
  addActivity(batch, orgId, {
    actorUid,
    action: 'delete',
    itemId: item.id,
    fields: item,
    summary: `Deleted ${typeLabels[item.type].toLowerCase()}`,
  });
  await batch.commit();
}
