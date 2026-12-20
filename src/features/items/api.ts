import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
  type Unsubscribe,
  type WriteBatch,
} from 'firebase/firestore';

import { ACTIVITY, ITEMS, ORGS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';

import { OPEN_STATUSES, typeLabels, type ActivityAction, type Item, type ItemFields } from './logic';
import { ACTIVITY_SCHEMA_VERSION, ITEM_SCHEMA_VERSION, parseItem } from './model';

const OPEN_LIMIT = 300;
const CLOSED_LIMIT = 100;
const CLOSED_WINDOW_DAYS = 30;

function toFirestore(fields: ItemFields) {
  return {
    ...fields,
    startAt: Timestamp.fromMillis(fields.startAt),
    endAt: fields.endAt != null ? Timestamp.fromMillis(fields.endAt) : null,
  };
}

function addActivity(
  batch: WriteBatch,
  orgId: string,
  entry: { actorUid: string; action: ActivityAction; itemId: string; fields: Pick<ItemFields, 'type' | 'title' | 'assigneeUid'>; summary: string },
) {
  const { db } = getFirebase();
  batch.set(doc(collection(db, ORGS, orgId, ACTIVITY)), {
    actorUid: entry.actorUid,
    action: entry.action,
    itemId: entry.itemId,
    itemType: entry.fields.type,
    itemTitle: entry.fields.title,
    assigneeUid: entry.fields.assigneeUid,
    summary: entry.summary.slice(0, 300),
    createdAt: serverTimestamp(),
    schemaVersion: ACTIVITY_SCHEMA_VERSION,
  });
}

function parseList(docs: { id: string; data: () => Record<string, unknown> }[]): Item[] {
  return docs.map((d) => parseItem(d.id, d.data())).filter((item): item is Item => item !== null);
}

export function listenToOpenItems(
  orgId: string,
  assigneeUid: string | null,
  onChange: (items: Item[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const base = collection(getFirebase().db, ORGS, orgId, ITEMS);
  const filters = [where('status', 'in', [...OPEN_STATUSES])];
  if (assigneeUid) filters.push(where('assigneeUid', '==', assigneeUid));
  return onSnapshot(query(base, ...filters, limit(OPEN_LIMIT)), (snap) => onChange(parseList(snap.docs)), onError);
}

export function listenToRecentlyClosed(
  orgId: string,
  now: number,
  onChange: (items: Item[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const since = Timestamp.fromMillis(now - CLOSED_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  return onSnapshot(
    query(
      collection(getFirebase().db, ORGS, orgId, ITEMS),
      where('updatedAt', '>=', since),
      orderBy('updatedAt', 'desc'),
      limit(CLOSED_LIMIT),
    ),
    (snap) => onChange(parseList(snap.docs).filter((item) => !OPEN_STATUSES.includes(item.status))),
    onError,
  );
}

export function listenToItem(
  orgId: string,
  itemId: string,
  onChange: (item: Item | null, fromCache: boolean) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    doc(getFirebase().db, ORGS, orgId, ITEMS, itemId),
    (snap) => onChange(snap.exists() ? parseItem(snap.id, snap.data()) : null, snap.metadata.fromCache),
    onError,
  );
}

export async function createItem(orgId: string, fields: ItemFields, actorUid: string): Promise<string> {
  const { db } = getFirebase();
  const ref = doc(collection(db, ORGS, orgId, ITEMS));
  const batch = writeBatch(db);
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
  await batch.commit();
  return ref.id;
}

export async function updateItem(
  orgId: string,
  itemId: string,
  fields: ItemFields,
  actorUid: string,
  change: { action: ActivityAction; summary: string },
): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.update(doc(db, ORGS, orgId, ITEMS, itemId), {
    ...toFirestore(fields),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  });
  addActivity(batch, orgId, { actorUid, action: change.action, itemId, fields, summary: change.summary });
  await batch.commit();
}

export async function deleteItem(orgId: string, item: Item, actorUid: string): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.delete(doc(db, ORGS, orgId, ITEMS, item.id));
  addActivity(batch, orgId, {
    actorUid,
    action: 'delete',
    itemId: item.id,
    fields: item,
    summary: `Deleted ${typeLabels[item.type].toLowerCase()}`,
  });
  await batch.commit();
}
