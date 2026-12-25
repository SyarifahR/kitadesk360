import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';

import type { Item } from '@/features/items/logic';
import { parseItem } from '@/features/items/model';
import { CLIENTS, ITEMS, ORGS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';

import type { Client, ClientFields, FoundName } from './logic';
import { CLIENT_SCHEMA_VERSION, parseClient } from './model';

const CLIENT_LIMIT = 500;
const ITEM_LIMIT = 300;
const LINKED_LIMIT = 50;
const WRITES_PER_BATCH = 400;

function clientsRef(orgId: string) {
  return collection(getFirebase().db, ORGS, orgId, CLIENTS);
}

function itemsRef(orgId: string) {
  return collection(getFirebase().db, ORGS, orgId, ITEMS);
}

function newClient(uid: string, fields: ClientFields) {
  return {
    ...fields,
    createdBy: uid,
    updatedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    schemaVersion: CLIENT_SCHEMA_VERSION,
  };
}

export function listenToClients(orgId: string, onChange: (clients: Client[]) => void, onError: () => void): Unsubscribe {
  return onSnapshot(
    query(clientsRef(orgId), limit(CLIENT_LIMIT)),
    (snap) => onChange(snap.docs.map((d) => parseClient(d.id, d.data())).filter((c): c is Client => c !== null)),
    onError,
  );
}

export function listenToClient(orgId: string, id: string, onChange: (client: Client | null) => void, onError: () => void): Unsubscribe {
  return onSnapshot(doc(clientsRef(orgId), id), (snap) => onChange(parseClient(snap.id, snap.data())), onError);
}

export async function loadClient(orgId: string, id: string): Promise<Client | null> {
  const snap = await getDoc(doc(clientsRef(orgId), id));
  return parseClient(snap.id, snap.data());
}

export async function createClient(orgId: string, uid: string, fields: ClientFields): Promise<string> {
  const ref = doc(clientsRef(orgId));
  await setDoc(ref, newClient(uid, fields));
  return ref.id;
}

export async function editClient(orgId: string, id: string, uid: string, fields: ClientFields): Promise<void> {
  await updateDoc(doc(clientsRef(orgId), id), { ...fields, updatedBy: uid, updatedAt: serverTimestamp() });
}

export async function deleteClient(orgId: string, id: string): Promise<void> {
  await deleteDoc(doc(clientsRef(orgId), id));
}

export async function loadClientItems(orgId: string, uid: string, clientId: string): Promise<Item[]> {
  const linked = where('clientId', '==', clientId);
  const results = await Promise.all([
    getDocs(query(itemsRef(orgId), where('visibility', '==', 'team'), linked, limit(LINKED_LIMIT))),
    getDocs(query(itemsRef(orgId), where('viewerUids', 'array-contains', uid), linked, limit(LINKED_LIMIT))),
  ]);
  const byId = new Map<string, Item>();
  for (const snap of results) {
    for (const d of snap.docs) {
      const item = parseItem(d.id, d.data());
      if (item) byId.set(item.id, item);
    }
  }
  return [...byId.values()].sort((a, b) => b.startAt - a.startAt);
}

export async function loadItemsWithOldNames(orgId: string, uid: string): Promise<Item[]> {
  const snap = await getDocs(
    query(itemsRef(orgId), where('viewerUids', 'array-contains', uid), where('type', '==', 'appointment'), limit(ITEM_LIMIT)),
  );
  return snap.docs.map((d) => parseItem(d.id, d.data())).filter((i): i is Item => i !== null && !!i.clientName && !i.clientId);
}

export async function addFoundNames(orgId: string, uid: string, names: FoundName[]): Promise<void> {
  const { db } = getFirebase();
  let batch = writeBatch(db);
  let writes = 0;
  for (const found of names) {
    if (writes > 0 && writes + found.itemIds.length + 1 > WRITES_PER_BATCH) {
      await batch.commit();
      batch = writeBatch(db);
      writes = 0;
    }
    const ref = found.match ? doc(clientsRef(orgId), found.match.id) : doc(clientsRef(orgId));
    if (!found.match) {
      batch.set(ref, newClient(uid, { name: found.name, company: null, phone: found.phone, email: null, notes: '' }));
      writes += 1;
    }
    for (const itemId of found.itemIds) {
      batch.update(doc(itemsRef(orgId), itemId), { clientId: ref.id, updatedBy: uid, updatedAt: serverTimestamp() });
      writes += 1;
    }
  }
  if (writes > 0) await batch.commit();
}
