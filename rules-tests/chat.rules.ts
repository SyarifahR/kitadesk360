import { test } from 'node:test';

import { collection, deleteDoc, doc, getDoc, getDocs, increment, limit, orderBy, query, setDoc, updateDoc, where, writeBatch, type Firestore } from 'firebase/firestore';

import { allowed, denied, loadRules, now, org } from './helpers';

const { as, anonymous, put } = loadRules('chat');
const channels = `${org}/channels`;
const DM = 'dm_ali_mei';

const message = (uid: string, text = 'Hello', extra: object = {}) => ({
  authorUid: uid,
  text,
  mentions: [],
  edited: false,
  deleted: false,
  createdAt: now(),
  editedAt: null,
  schemaVersion: 1,
  ...extra,
});

const people = (channel: string) => (channel === 'team' ? { kind: 'team', memberUids: [] } : { kind: 'dm', memberUids: channel.split('_').slice(1) });

type Options = { text?: string; first?: boolean; channel?: object; message?: object };

function send(db: Firestore, uid: string, channel: string, id: string, { text = 'Hello', first = false, ...extra }: Options = {}) {
  const batch = writeBatch(db);
  batch.set(doc(db, `${channels}/${channel}/messages/${id}`), message(uid, text, extra.message));
  batch.set(
    doc(db, `${channels}/${channel}`),
    {
      ...people(channel),
      count: increment(1),
      lastText: text,
      lastAuthorUid: uid,
      lastAt: now(),
      lastMessageId: id,
      schemaVersion: 1,
      ...(first ? { createdAt: now() } : {}),
      ...extra.channel,
    },
    { merge: true },
  );
  return batch.commit();
}

const existing = (channel: string, extra: object = {}) =>
  put(`${channels}/${channel}`, {
    ...people(channel),
    count: 3,
    lastText: 'Hello',
    lastAuthorUid: 'ali',
    lastAt: now(),
    lastMessageId: 'm3',
    createdAt: now(),
    schemaVersion: 1,
    ...extra,
  });

test('everyone in the team can start, read and write in the team channel', async () => {
  await allowed(getDoc(doc(as('mei'), `${channels}/team`)));
  await allowed(send(as('mei'), 'mei', 'team', 'm1', { first: true }));
  await allowed(send(as('ali'), 'ali', 'team', 'm2'));
  await denied(send(as('siti'), 'siti', 'team', 'm3', { first: true }));
  await allowed(getDocs(query(collection(as('owner'), `${channels}/team/messages`), orderBy('createdAt', 'desc'), limit(40))));
  for (const db of [as('outsider'), as('newcomer'), anonymous()]) {
    await denied(getDoc(doc(db, `${channels}/team`)));
    await denied(getDocs(collection(db, `${channels}/team/messages`)));
  }
  await denied(send(as('outsider'), 'outsider', 'team', 'm4'));
});

test('direct messages are only for the two people, not even the Owner', async () => {
  await allowed(getDoc(doc(as('mei'), `${channels}/${DM}`)));
  await allowed(send(as('mei'), 'mei', DM, 'm1', { first: true }));
  await allowed(send(as('ali'), 'ali', DM, 'm2'));
  await allowed(getDocs(query(collection(as('ali'), channels), where('memberUids', 'array-contains', 'ali'))));
  await allowed(getDocs(collection(as('ali'), `${channels}/${DM}/messages`)));
  for (const uid of ['owner', 'lead', 'siti', 'outsider']) {
    await denied(getDoc(doc(as(uid), `${channels}/${DM}`)));
    await denied(getDoc(doc(as(uid), `${channels}/${DM}/messages/m1`)));
    await denied(getDocs(collection(as(uid), `${channels}/${DM}/messages`)));
    await denied(getDocs(query(collection(as(uid), channels), where('memberUids', 'array-contains', 'ali'))));
    await denied(send(as(uid), uid, DM, 'm3'));
  }
  await denied(getDocs(collection(as('owner'), channels)));
});

test('a conversation needs the right two people and the right id', async () => {
  await denied(send(as('mei'), 'mei', 'dm_mei_ali', 'm1', { first: true }));
  await denied(send(as('mei'), 'mei', 'dm_mei_outsider', 'm1', { first: true }));
  await denied(send(as('mei'), 'mei', 'dm_mei_mei', 'm1', { first: true }));
  await denied(send(as('mei'), 'mei', 'random', 'm1', { first: true }));
  await denied(send(as('mei'), 'mei', DM, 'm1', { first: true, channel: { memberUids: ['ali', 'mei', 'siti'] } }));
  await denied(send(as('mei'), 'mei', DM, 'm1', { first: true, channel: { kind: 'team' } }));
  await denied(send(as('mei'), 'mei', 'team', 'm1', { first: true, channel: { memberUids: ['mei'] } }));
  await denied(send(as('mei'), 'mei', DM, 'm1', { first: true, channel: { count: 40 } }));
  await denied(send(as('mei'), 'mei', DM, 'm1', { first: true, channel: { extra: 1 } }));
});

test('messages cannot be forged, oversized or sent without updating the conversation', async () => {
  await existing('team');
  const db = as('mei');
  await denied(send(db, 'ali', 'team', 'm4'));
  await denied(send(db, 'mei', 'team', 'm4', { message: { authorUid: 'ali' } }));
  await denied(send(db, 'mei', 'team', 'm4', { text: '' }));
  await denied(send(db, 'mei', 'team', 'm4', { text: 'a'.repeat(1001) }));
  await denied(send(db, 'mei', 'team', 'm4', { channel: { lastText: 'Something else' } }));
  await denied(send(db, 'mei', 'team', 'm4', { channel: { count: 3 } }));
  await denied(send(db, 'mei', 'team', 'm4', { message: { image: 'x' } }));
  await denied(send(db, 'mei', 'team', 'm4', { message: { mentions: Array.from({ length: 21 }, (_, i) => `u${i}`) } }));
  await denied(setDoc(doc(db, `${channels}/team/messages/m4`), message('mei')));
  await denied(updateDoc(doc(db, `${channels}/team`), { lastText: 'Changed' }));
  await denied(updateDoc(doc(db, `${channels}/team`), { count: increment(1) }));
  await denied(deleteDoc(doc(as('owner'), `${channels}/team`)));
  await allowed(send(db, 'mei', 'team', 'm4', { text: 'a'.repeat(1000) }));
  await denied(send(as('ali'), 'ali', 'team', 'm4', { text: 'Replaced' }));
});

test('people edit or delete only their own messages, and the preview follows', async () => {
  await allowed(send(as('mei'), 'mei', 'team', 'm1', { first: true }));
  await allowed(send(as('mei'), 'mei', 'team', 'm2'));
  const change = (uid: string, id: string, patch: object, lastText?: string) => {
    const db = as(uid);
    const batch = writeBatch(db);
    batch.update(doc(db, `${channels}/team/messages/${id}`), { editedAt: now(), ...patch });
    if (lastText !== undefined) batch.update(doc(db, `${channels}/team`), { lastText });
    return batch.commit();
  };
  await allowed(change('mei', 'm1', { text: 'Older', edited: true }));
  await denied(change('mei', 'm2', { text: 'Newer', edited: true }));
  await allowed(change('mei', 'm2', { text: 'Newer', edited: true }, 'Newer'));
  await denied(change('mei', 'm2', { text: 'Newer', edited: true }, 'Other words'));
  await denied(change('mei', 'm1', { text: 'Hidden change', edited: false }));
  await denied(change('mei', 'm1', { text: 'x', edited: true, authorUid: 'ali' }));
  for (const uid of ['ali', 'owner']) {
    await denied(change(uid, 'm1', { text: 'x', edited: true }));
    await denied(change(uid, 'm1', { text: '', mentions: [], deleted: true }));
    await denied(deleteDoc(doc(as(uid), `${channels}/team/messages/m1`)));
  }
  await denied(change('mei', 'm2', { text: 'Newer', deleted: true }, 'Newer'));
  await allowed(change('mei', 'm2', { text: '', mentions: [], deleted: true }, ''));
  await denied(change('mei', 'm2', { text: 'Back', edited: true, deleted: false }, 'Back'));
  await denied(deleteDoc(doc(as('mei'), `${channels}/team/messages/m1`)));
});

test('each person records only what they have read themselves', async () => {
  await existing('team');
  await existing(DM);
  const team = (uid: string, whose = uid) => doc(as(uid), `${channels}/team/reads/${whose}`);
  await allowed(getDoc(team('mei')));
  await allowed(setDoc(team('mei'), { count: 3, at: now() }));
  await denied(setDoc(team('mei'), { count: 4, at: now() }));
  await denied(setDoc(team('mei'), { count: -1, at: now() }));
  await denied(setDoc(team('mei'), { count: 3, at: now(), extra: 1 }));
  await denied(setDoc(team('ali', 'mei'), { count: 1, at: now() }));
  await denied(getDoc(team('owner', 'mei')));
  await denied(setDoc(team('outsider'), { count: 1, at: now() }));
  const dm = (uid: string) => doc(as(uid), `${channels}/${DM}`);
  await allowed(updateDoc(dm('mei'), { 'reads.mei': { count: 3, at: now() } }));
  await allowed(updateDoc(dm('ali'), { 'reads.ali': { count: 2, at: now() } }));
  await denied(updateDoc(dm('ali'), { 'reads.mei': { count: 1, at: now() } }));
  await denied(updateDoc(dm('mei'), { 'reads.mei': { count: 9, at: now() } }));
  await denied(updateDoc(dm('owner'), { 'reads.owner': { count: 1, at: now() } }));
  await denied(updateDoc(doc(as('mei'), `${channels}/team`), { 'reads.mei': { count: 1, at: now() } }));
});

test('nobody can write to someone who has left, but the old messages stay readable', async () => {
  await existing('dm_gone_mei');
  await allowed(getDoc(doc(as('mei'), `${channels}/dm_gone_mei`)));
  await denied(send(as('mei'), 'mei', 'dm_gone_mei', 'm4'));
});

test('only the made-up demo accounts can clear a chat, to reset the demo', async () => {
  const logins: Record<string, string> = { owner: 'head', lead: 'lead', ali: 'sales', mei: 'growth' };
  const demo = (uid: string) => as(uid, `${logins[uid] ?? uid}@kitadesk.example`);
  const fill = async () => {
    for (const channel of ['team', DM]) {
      await existing(channel);
      await put(`${channels}/${channel}/messages/m3`, message('ali'));
    }
    await put(`${channels}/team/reads/mei`, { count: 3, at: now() });
  };
  await fill();
  for (const db of [as('owner'), as('ali'), as('owner', 'head@kitadesk.example.com'), as('owner', 'someone@kitadesk.example'), demo('lead'), demo('outsider')]) {
    await denied(deleteDoc(doc(db, `${channels}/team/messages/m3`)));
    await denied(deleteDoc(doc(db, `${channels}/team`)));
  }
  await allowed(deleteDoc(doc(demo('owner'), `${channels}/team/messages/m3`)));
  await allowed(deleteDoc(doc(demo('owner'), `${channels}/team`)));
  await denied(deleteDoc(doc(as('mei'), `${channels}/${DM}/messages/m3`)));
  await denied(deleteDoc(doc(as('mei', 'mei@kitadesk.example'), `${channels}/${DM}/messages/m3`)));
  await denied(deleteDoc(doc(demo('owner'), `${channels}/${DM}/messages/m3`)));
  await allowed(deleteDoc(doc(demo('mei'), `${channels}/${DM}/messages/m3`)));
  await allowed(deleteDoc(doc(demo('ali'), `${channels}/${DM}`)));
  await denied(deleteDoc(doc(as('mei'), `${channels}/team/reads/mei`)));
  await denied(deleteDoc(doc(demo('ali'), `${channels}/team/reads/mei`)));
  await allowed(deleteDoc(doc(demo('mei'), `${channels}/team/reads/mei`)));
});

test('only Owners and Leaders post announcements, and everyone in the team reads them', async () => {
  const path = `${org}/announcements`;
  const post = (uid: string, extra: object = {}) => ({ authorUid: uid, title: 'Holiday', text: 'Office closed', createdAt: now(), editedAt: null, schemaVersion: 1, ...extra });
  await allowed(setDoc(doc(as('owner'), `${path}/a1`), post('owner')));
  await allowed(setDoc(doc(as('lead'), `${path}/a2`), post('lead')));
  await denied(setDoc(doc(as('mei'), `${path}/a3`), post('mei')));
  await denied(setDoc(doc(as('lead'), `${path}/a3`), post('owner')));
  await denied(setDoc(doc(as('lead'), `${path}/a3`), post('lead', { title: '' })));
  await denied(setDoc(doc(as('lead'), `${path}/a3`), post('lead', { text: 'a'.repeat(2001) })));
  await denied(setDoc(doc(as('lead'), `${path}/a3`), post('lead', { pinned: true })));
  await allowed(getDocs(query(collection(as('mei'), path), orderBy('createdAt', 'desc'), limit(20))));
  await denied(getDocs(collection(as('outsider'), path)));
  await allowed(updateDoc(doc(as('lead'), `${path}/a2`), { text: 'Changed', editedAt: now() }));
  await denied(updateDoc(doc(as('lead'), `${path}/a1`), { text: 'Changed', editedAt: now() }));
  await denied(updateDoc(doc(as('owner'), `${path}/a2`), { text: 'Changed', editedAt: now() }));
  await denied(deleteDoc(doc(as('lead'), `${path}/a1`)));
  await denied(deleteDoc(doc(as('mei'), `${path}/a1`)));
  await allowed(deleteDoc(doc(as('owner'), `${path}/a2`)));
  const seen = (uid: string, whose = uid) => doc(as(uid), `${org}/announcementReads/${whose}`);
  await allowed(getDoc(seen('mei')));
  await allowed(setDoc(seen('mei'), { at: now() }));
  await denied(setDoc(seen('mei'), { at: now(), more: 1 }));
  await denied(getDoc(seen('owner', 'mei')));
  await denied(setDoc(seen('ali', 'mei'), { at: now() }));
});

test('chat and announcement notification choices are checked', async () => {
  const mine = doc(as('mei'), `${org}/notifySettings/mei`);
  const choices = (extra: object) => ({ updatedAt: now(), schemaVersion: 1, ...extra });
  await allowed(setDoc(mine, choices({ teamChat: 'mentions', direct: 'off', announcements: false })));
  await denied(setDoc(mine, choices({ teamChat: 'some' })));
  await denied(setDoc(mine, choices({ direct: true })));
  await denied(setDoc(mine, choices({ announcements: 'yes' })));
});
