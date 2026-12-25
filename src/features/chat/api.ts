import { FirebaseError } from 'firebase/app';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';

import { CHANNELS, MESSAGES, ORGS, READS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';

import { PAGE_SIZE, TEAM, type ChatChannel, type ChatMessage, type ChatRead } from './logic';
import { CHAT_SCHEMA_VERSION, parseChannel, parseMessage, parseRead } from './model';

function db() {
  return getFirebase().db;
}

function channelRef(orgId: string, channelId: string) {
  return doc(db(), ORGS, orgId, CHANNELS, channelId);
}

function messagesRef(orgId: string, channelId: string) {
  return collection(db(), ORGS, orgId, CHANNELS, channelId, MESSAGES);
}

function teamReadRef(orgId: string, uid: string) {
  return doc(db(), ORGS, orgId, CHANNELS, TEAM, READS, uid);
}

export type ChatListeners = {
  onTeam: (channel: ChatChannel | null) => void;
  onTeamRead: (read: ChatRead | null) => void;
  onDirect: (channels: ChatChannel[]) => void;
  onError: () => void;
};

export function listenToChat(orgId: string, uid: string, { onTeam, onTeamRead, onDirect, onError }: ChatListeners): Unsubscribe {
  const stops = [
    onSnapshot(channelRef(orgId, TEAM), (snap) => onTeam(parseChannel(snap.id, snap.data())), onError),
    onSnapshot(teamReadRef(orgId, uid), (snap) => onTeamRead(parseRead(snap.data({ serverTimestamps: 'estimate' }))), onError),
    onSnapshot(
      query(collection(db(), ORGS, orgId, CHANNELS), where('memberUids', 'array-contains', uid)),
      (snap) => onDirect(snap.docs.map((d) => parseChannel(d.id, d.data())).filter((c): c is ChatChannel => c !== null)),
      onError,
    ),
  ];
  return () => stops.forEach((stop) => stop());
}

function parseMessages(docs: { id: string; data: () => Record<string, unknown> }[]): ChatMessage[] {
  return docs.map((d) => parseMessage(d.id, d.data())).filter((m): m is ChatMessage => m !== null);
}

export function listenToMessages(
  orgId: string,
  channelId: string,
  onChange: (messages: ChatMessage[], full: boolean) => void,
  onError: () => void,
): Unsubscribe {
  return onSnapshot(
    query(messagesRef(orgId, channelId), orderBy('createdAt', 'desc'), limit(PAGE_SIZE)),
    (snap) => onChange(parseMessages(snap.docs), snap.size === PAGE_SIZE),
    onError,
  );
}

export async function loadOlderMessages(orgId: string, channelId: string, before: number): Promise<{ messages: ChatMessage[]; more: boolean }> {
  const snap = await getDocs(
    query(messagesRef(orgId, channelId), orderBy('createdAt', 'desc'), startAfter(Timestamp.fromMillis(before + 1)), limit(PAGE_SIZE + 1)),
  );
  return { messages: parseMessages(snap.docs), more: snap.size === PAGE_SIZE + 1 };
}

type Outbound = { orgId: string; channelId: string; memberUids: string[]; uid: string; text: string; mentions: string[]; started: boolean };

export async function sendMessage({ orgId, channelId, memberUids, uid, text, mentions, started }: Outbound): Promise<void> {
  const body = text.trim();
  const message = doc(messagesRef(orgId, channelId));
  const commit = (create: boolean) => {
    const batch = writeBatch(db());
    batch.set(message, {
      authorUid: uid,
      text: body,
      mentions,
      edited: false,
      deleted: false,
      createdAt: serverTimestamp(),
      editedAt: null,
      schemaVersion: CHAT_SCHEMA_VERSION,
    });
    batch.set(
      channelRef(orgId, channelId),
      {
        kind: channelId === TEAM ? 'team' : 'dm',
        memberUids: channelId === TEAM ? [] : [...memberUids].sort(),
        count: increment(1),
        lastText: body,
        lastAuthorUid: uid,
        lastAt: serverTimestamp(),
        lastMessageId: message.id,
        schemaVersion: CHAT_SCHEMA_VERSION,
        ...(create ? { createdAt: serverTimestamp() } : {}),
      },
      { merge: true },
    );
    return batch.commit();
  };
  try {
    await commit(!started);
  } catch (error) {
    if (!(error instanceof FirebaseError) || error.code !== 'permission-denied') throw error;
    await commit(started);
  }
}

type Change = { orgId: string; channelId: string; messageId: string; isLast: boolean };

async function changeMessage({ orgId, channelId, messageId, isLast }: Change, text: string, patch: object): Promise<void> {
  const commit = (last: boolean) => {
    const batch = writeBatch(db());
    batch.update(doc(messagesRef(orgId, channelId), messageId), { text, ...patch, editedAt: serverTimestamp() });
    if (last) batch.update(channelRef(orgId, channelId), { lastText: text });
    return batch.commit();
  };
  try {
    await commit(isLast);
  } catch (error) {
    if (!(error instanceof FirebaseError) || error.code !== 'permission-denied') throw error;
    await commit(!isLast);
  }
}

export async function editMessage(change: Change, text: string, mentions: string[]): Promise<void> {
  await changeMessage(change, text.trim(), { mentions, edited: true });
}

export async function deleteMessage(change: Change): Promise<void> {
  await changeMessage(change, '', { mentions: [], deleted: true });
}

export async function markRead(orgId: string, channelId: string, uid: string, count: number): Promise<void> {
  const read = { count, at: serverTimestamp() };
  if (channelId === TEAM) await setDoc(teamReadRef(orgId, uid), read);
  else await updateDoc(channelRef(orgId, channelId), { [`reads.${uid}`]: read });
}

export async function startReadingTeam(orgId: string, uid: string, count: number): Promise<void> {
  const known = await getDocFromServer(teamReadRef(orgId, uid));
  if (!known.exists()) await markRead(orgId, TEAM, uid, count);
}
