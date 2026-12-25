import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentSnapshot,
  type QueryConstraint,
  type QuerySnapshot,
  type Unsubscribe,
} from 'firebase/firestore';

import { changedFields } from '@/lib/changes';
import { DEALS, ORGS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';
import { listenToDoc } from '@/lib/listenToDoc';
import { listenToList } from '@/lib/listenToList';
import { newestFirstId } from '@/lib/newestFirst';

import { CLOSED_STAGES, OPEN_DEAL_LIMIT, OPEN_STAGES, type ClosedAt, type Deal, type DealFields, type Stage } from './logic';
import { DEAL_SCHEMA_VERSION, parseDeal } from './model';

const LINKED = [
  ['stage', 'closedAt'],
  ['clientId', 'clientName'],
] as const;
const LIST_LIMIT = 300;
const CLIENT_LIMIT = 200;

function dealsRef(orgId: string) {
  return collection(getFirebase().db, ORGS, orgId, DEALS);
}

function read(snap: DocumentSnapshot): Deal | null {
  return parseDeal(snap.id, snap.data({ serverTimestamps: 'estimate' }));
}

function readAll(snap: QuerySnapshot): Deal[] {
  return snap.docs.map(read).filter((d): d is Deal => d !== null);
}

function mine(ownerUid: string | null): QueryConstraint[] {
  return ownerUid ? [where('ownerUid', '==', ownerUid)] : [];
}

function closedValue(closedAt: ClosedAt) {
  if (closedAt === 'now') return serverTimestamp();
  return closedAt == null ? null : Timestamp.fromMillis(closedAt);
}

export function listenToOpenDeals(orgId: string, ownerUid: string | null, onChange: (deals: Deal[]) => void, onError: () => void): Unsubscribe {
  return listenToList(
    query(dealsRef(orgId), ...mine(ownerUid), where('stage', 'in', [...OPEN_STAGES]), limit(OPEN_DEAL_LIMIT)),
    (snap) => onChange(readAll(snap)),
    onError,
  );
}

export function listenToClosedDeals(
  orgId: string,
  ownerUid: string | null,
  range: { start: number; end: number | null },
  onChange: (deals: Deal[]) => void,
  onError: () => void,
): Unsubscribe {
  const parts = ownerUid
    ? [...mine(ownerUid), where('stage', 'in', [...CLOSED_STAGES])]
    : [
        where('closedAt', '>=', Timestamp.fromMillis(range.start)),
        ...(range.end != null ? [where('closedAt', '<', Timestamp.fromMillis(range.end))] : []),
      ];
  return listenToList(query(dealsRef(orgId), ...parts, limit(LIST_LIMIT)), (snap) => onChange(readAll(snap)), onError);
}

export function listenToNewDeals(
  orgId: string,
  ownerUid: string | null,
  range: { start: number; end: number | null },
  onChange: (deals: Deal[]) => void,
  onError: () => void,
): Unsubscribe {
  const parts = ownerUid
    ? mine(ownerUid)
    : [
        where('createdAt', '>=', Timestamp.fromMillis(range.start)),
        ...(range.end != null ? [where('createdAt', '<', Timestamp.fromMillis(range.end))] : []),
      ];
  return listenToList(query(dealsRef(orgId), ...parts, limit(LIST_LIMIT)), (snap) => onChange(readAll(snap)), onError);
}

export function listenToDeal(orgId: string, id: string, onChange: (deal: Deal | null) => void, onError: () => void): Unsubscribe {
  return listenToDoc(doc(dealsRef(orgId), id), (snap) => onChange(read(snap)), onError);
}

export async function loadClientDeals(orgId: string, clientId: string, ownerUid: string | null): Promise<Deal[]> {
  return readAll(await getDocs(query(dealsRef(orgId), ...mine(ownerUid), where('clientId', '==', clientId), limit(CLIENT_LIMIT))));
}

export async function createDeal(orgId: string, uid: string, fields: DealFields): Promise<string> {
  const ref = doc(dealsRef(orgId), newestFirstId());
  await setDoc(ref, {
    ...fields,
    closedAt: closedValue(fields.closedAt),
    sortOrder: 0,
    createdBy: uid,
    updatedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    schemaVersion: DEAL_SCHEMA_VERSION,
  });
  return ref.id;
}

export async function editDeal(orgId: string, before: Deal, uid: string, fields: DealFields): Promise<void> {
  const { closedAt, ...changed } = changedFields<Partial<DealFields>>(before, fields, LINKED);
  await updateDoc(doc(dealsRef(orgId), before.id), {
    ...changed,
    ...(closedAt === undefined ? {} : { closedAt: closedValue(closedAt) }),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  });
}

export async function moveDeal(orgId: string, id: string, uid: string, stage: Stage, closedAt: ClosedAt): Promise<void> {
  await updateDoc(doc(dealsRef(orgId), id), { stage, closedAt: closedValue(closedAt), updatedBy: uid, updatedAt: serverTimestamp() });
}

export async function deleteDeal(orgId: string, id: string): Promise<void> {
  await deleteDoc(doc(dealsRef(orgId), id));
}
