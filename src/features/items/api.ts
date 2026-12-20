import {
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
  type QueryConstraint,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore';

import { ACTIVITY, COMMENTS, ITEMS, NOTICES, ORGS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';

import {
  declineFields,
  itemFieldsOf,
  rescheduleText,
  OPEN_STATUSES,
  STATUSES,
  typeLabels,
  type ActivityAction,
  type Item,
  type ItemFields,
} from './logic';
import {
  ACTIVITY_SCHEMA_VERSION,
  COMMENT_SCHEMA_VERSION,
  ITEM_SCHEMA_VERSION,
  NOTICE_SCHEMA_VERSION,
  parseComment,
  parseItem,
  parseNotice,
  type ItemComment,
  type Notice,
  type NoticeKind,
} from './model';

const LIST_LIMIT = 300;
const COMMENT_LIMIT = 100;
const NOTICE_LIMIT = 30;
const NOTICE_FANOUT = 20;
const CLOSED_STATUSES = STATUSES.filter((s) => !OPEN_STATUSES.includes(s));

function db() {
  return getFirebase().db;
}

function toFirestore(fields: ItemFields) {
  return {
    ...fields,
    startAt: Timestamp.fromMillis(fields.startAt),
    endAt: fields.endAt != null ? Timestamp.fromMillis(fields.endAt) : null,
  };
}

function assignedText(type: ItemFields['type']): string {
  return `Assigned you a ${typeLabels[type].toLowerCase()}. Accept it or send feedback.`;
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
  batch.set(doc(collection(db(), ORGS, orgId, ACTIVITY)), {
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
  notice: { kind: NoticeKind; fromUid: string; toUids: string[]; itemId: string; itemTitle: string; text: string },
) {
  const recipients = [...new Set(notice.toUids)].filter((u) => u !== notice.fromUid).slice(0, NOTICE_FANOUT);
  for (const toUid of recipients) {
    batch.set(doc(collection(db(), ORGS, orgId, NOTICES)), {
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
}

function parseList(docs: { id: string; data: () => Record<string, unknown> }[]): Item[] {
  return docs.map((d) => parseItem(d.id, d.data())).filter((item): item is Item => item !== null);
}

function listenMerged(
  orgId: string,
  uid: string,
  statuses: readonly string[],
  onChange: (items: Item[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const base = collection(db(), ORGS, orgId, ITEMS);
  const parts: QueryConstraint[][] = [
    [where('visibility', '==', 'team'), where('status', 'in', [...statuses])],
    [where('viewerUids', 'array-contains', uid), where('status', 'in', [...statuses])],
  ];
  const results: (Item[] | null)[] = parts.map(() => null);
  const emit = () => {
    if (results.some((r) => r === null)) return;
    const byId = new Map<string, Item>();
    for (const list of results) for (const item of list ?? []) byId.set(item.id, item);
    onChange([...byId.values()]);
  };
  const stops = parts.map((constraints, index) =>
    onSnapshot(
      query(base, ...constraints, limit(LIST_LIMIT)),
      (snap) => {
        results[index] = parseList(snap.docs);
        emit();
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

export function listenToClosedItems(
  orgId: string,
  uid: string,
  onChange: (items: Item[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return listenMerged(orgId, uid, CLOSED_STATUSES, onChange, onError);
}

export function listenToItem(
  orgId: string,
  itemId: string,
  onChange: (item: Item | null, fromCache: boolean) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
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
  const snap = await getDocs(query(collection(db(), ORGS, orgId, ITEMS), where('schemaVersion', '==', 1), limit(LIST_LIMIT)));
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

export async function createItem(orgId: string, fields: ItemFields, actorUid: string): Promise<string> {
  const ref = doc(collection(db(), ORGS, orgId, ITEMS));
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
  addNotices(batch, orgId, {
    kind: 'assigned',
    fromUid: actorUid,
    toUids: fields.assigneeUids,
    itemId: ref.id,
    itemTitle: fields.title,
    text: assignedText(fields.type),
  });
  await batch.commit();
  return ref.id;
}

export async function updateItem(
  orgId: string,
  before: Item,
  fields: ItemFields,
  actorUid: string,
  change: { action: ActivityAction; summary: string },
  timeZone?: string,
): Promise<void> {
  const batch = writeBatch(db());
  const { acceptedUids, rankBy, ...rest } = toFirestore(fields);
  const peopleChanged = !sameSet(fields.assigneeUids, before.assigneeUids);
  batch.update(doc(db(), ORGS, orgId, ITEMS, before.id), {
    ...rest,
    ...(peopleChanged || !isCurrent(before) ? { acceptedUids, rankBy } : {}),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
    schemaVersion: ITEM_SCHEMA_VERSION,
  });
  addActivity(batch, orgId, { actorUid, action: change.action, itemId: before.id, fields, summary: change.summary });
  const added = fields.assigneeUids.filter((u) => !before.assigneeUids.includes(u));
  addNotices(batch, orgId, {
    kind: 'assigned',
    fromUid: actorUid,
    toUids: added,
    itemId: before.id,
    itemTitle: fields.title,
    text: assignedText(fields.type),
  });
  const moved = timeZone ? rescheduleText(before, fields, timeZone) : null;
  if (moved) {
    addNotices(batch, orgId, {
      kind: 'rescheduled',
      fromUid: actorUid,
      toUids: [before.createdBy, ...fields.assigneeUids].filter((u) => !added.includes(u)),
      itemId: before.id,
      itemTitle: fields.title,
      text: moved,
    });
  }
  await batch.commit();
}

export async function acceptItem(orgId: string, item: Item, actorUid: string): Promise<void> {
  const batch = writeBatch(db());
  const fields = { ...itemFieldsOf(item), acceptedUids: [...item.acceptedUids, actorUid] };
  batch.update(doc(db(), ORGS, orgId, ITEMS, item.id), {
    ...(isCurrent(item)
      ? { acceptedUids: arrayUnion(actorUid) }
      : { acceptedUids: fields.acceptedUids, rankBy: {}, schemaVersion: ITEM_SCHEMA_VERSION }),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  });
  addActivity(batch, orgId, { actorUid, action: 'accept', itemId: item.id, fields, summary: 'Accepted the assignment' });
  addNotices(batch, orgId, {
    kind: 'accepted',
    fromUid: actorUid,
    toUids: [item.createdBy],
    itemId: item.id,
    itemTitle: item.title,
    text: `Accepted your ${typeLabels[item.type].toLowerCase()}`,
  });
  await batch.commit();
}

export async function setMyRank(
  orgId: string,
  item: Item,
  actorUid: string,
  value: number | null,
  summary: string,
): Promise<void> {
  const batch = writeBatch(db());
  const rank = isCurrent(item)
    ? { [`rankBy.${actorUid}`]: value ?? deleteField() }
    : { rankBy: value == null ? {} : { [actorUid]: value }, acceptedUids: item.acceptedUids, schemaVersion: ITEM_SCHEMA_VERSION };
  batch.update(doc(db(), ORGS, orgId, ITEMS, item.id), {
    ...rank,
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  });
  addActivity(batch, orgId, { actorUid, action: 'reorder', itemId: item.id, fields: item, summary });
  await batch.commit();
}

export async function declineItem(orgId: string, item: Item, actorUid: string, reason: string): Promise<void> {
  const after = declineFields(itemFieldsOf(item), item.createdBy, actorUid);
  const text = reason.trim();
  const batch = writeBatch(db());
  const itemRef = doc(db(), ORGS, orgId, ITEMS, item.id);
  batch.update(itemRef, {
    assigneeUids: after.assigneeUids,
    declinedUids: after.declinedUids,
    acceptedUids: after.acceptedUids,
    ...(isCurrent(item)
      ? { [`rankBy.${actorUid}`]: deleteField() }
      : { rankBy: {}, schemaVersion: ITEM_SCHEMA_VERSION }),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  });
  addActivity(batch, orgId, { actorUid, action: 'decline', itemId: item.id, fields: after, summary: `Declined: ${text}` });
  batch.set(doc(collection(itemRef, COMMENTS)), {
    authorUid: actorUid,
    text,
    kind: 'decline',
    createdAt: serverTimestamp(),
    schemaVersion: COMMENT_SCHEMA_VERSION,
  });
  addNotices(batch, orgId, {
    kind: 'declined',
    fromUid: actorUid,
    toUids: [item.createdBy],
    itemId: item.id,
    itemTitle: item.title,
    text,
  });
  await batch.commit();
}

export async function addComment(orgId: string, item: Item, actorUid: string, text: string): Promise<void> {
  const body = text.trim();
  const batch = writeBatch(db());
  batch.set(doc(collection(db(), ORGS, orgId, ITEMS, item.id, COMMENTS)), {
    authorUid: actorUid,
    text: body,
    kind: 'comment',
    createdAt: serverTimestamp(),
    schemaVersion: COMMENT_SCHEMA_VERSION,
  });
  addNotices(batch, orgId, {
    kind: 'comment',
    fromUid: actorUid,
    toUids: [item.createdBy, ...item.assigneeUids],
    itemId: item.id,
    itemTitle: item.title,
    text: body,
  });
  await batch.commit();
}

export function listenToComments(
  orgId: string,
  itemId: string,
  onChange: (comments: ItemComment[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db(), ORGS, orgId, ITEMS, itemId, COMMENTS), orderBy('createdAt', 'asc'), limit(COMMENT_LIMIT)),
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

export async function markNoticesRead(orgId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const batch = writeBatch(db());
  for (const id of ids) batch.update(doc(db(), ORGS, orgId, NOTICES, id), { read: true });
  await batch.commit();
}

export async function deleteItem(orgId: string, item: Item, actorUid: string): Promise<void> {
  const batch = writeBatch(db());
  batch.delete(doc(db(), ORGS, orgId, ITEMS, item.id));
  addActivity(batch, orgId, {
    actorUid,
    action: 'delete',
    itemId: item.id,
    fields: item,
    summary: `Deleted ${typeLabels[item.type].toLowerCase()}`,
  });
  await batch.commit();
}
