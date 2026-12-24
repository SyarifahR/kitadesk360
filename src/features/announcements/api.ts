import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';

import { ANNOUNCEMENT_READS, ANNOUNCEMENTS, ORGS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';

import type { Announcement } from './logic';
import { ANNOUNCEMENT_SCHEMA_VERSION, parseAnnouncement, parseReadAt } from './model';

function postsRef(orgId: string) {
  return collection(getFirebase().db, ORGS, orgId, ANNOUNCEMENTS);
}

function readRef(orgId: string, uid: string) {
  return doc(getFirebase().db, ORGS, orgId, ANNOUNCEMENT_READS, uid);
}

export function listenToAnnouncements(
  orgId: string,
  count: number,
  onChange: (posts: Announcement[], full: boolean) => void,
  onError: () => void,
): Unsubscribe {
  return onSnapshot(
    query(postsRef(orgId), orderBy('createdAt', 'desc'), limit(count)),
    (snap) =>
      onChange(
        snap.docs.map((d) => parseAnnouncement(d.id, d.data())).filter((p): p is Announcement => p !== null),
        snap.size === count,
      ),
    onError,
  );
}

export function listenToAnnouncementRead(orgId: string, uid: string, onChange: (readAt: number | null) => void, onError: () => void): Unsubscribe {
  return onSnapshot(readRef(orgId, uid), (snap) => onChange(parseReadAt(snap.data({ serverTimestamps: 'estimate' }))), onError);
}

export async function loadAnnouncement(orgId: string, id: string): Promise<Announcement | null> {
  const snap = await getDoc(doc(postsRef(orgId), id));
  return parseAnnouncement(snap.id, snap.data());
}

export async function createAnnouncement(orgId: string, uid: string, title: string, text: string): Promise<void> {
  await setDoc(doc(postsRef(orgId)), {
    authorUid: uid,
    title: title.trim(),
    text: text.trim(),
    createdAt: serverTimestamp(),
    editedAt: null,
    schemaVersion: ANNOUNCEMENT_SCHEMA_VERSION,
  });
}

export async function editAnnouncement(orgId: string, id: string, title: string, text: string): Promise<void> {
  await updateDoc(doc(postsRef(orgId), id), { title: title.trim(), text: text.trim(), editedAt: serverTimestamp() });
}

export async function deleteAnnouncement(orgId: string, id: string): Promise<void> {
  await deleteDoc(doc(postsRef(orgId), id));
}

export async function markAnnouncementsRead(orgId: string, uid: string): Promise<void> {
  await setDoc(readRef(orgId, uid), { at: serverTimestamp() });
}
