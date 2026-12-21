import { test } from 'node:test';

import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';

import { activity, allowed, at, comment, denied, item, notice, now, org, stamp, loadRules } from './helpers';

const { as, put } = loadRules('records');
const path = `${org}/items/i1`;
const comments = `${path}/comments`;
const notices = `${org}/notices`;
const history = `${org}/activity`;

const shared = () => item({ createdBy: 'mei', pic: 'ali', people: ['mei', 'siti'] });

test('only the people involved read and write comments', async () => {
  await put(path, shared());
  await put(`${comments}/c1`, comment('mei'));
  for (const uid of ['mei', 'ali', 'siti']) {
    await allowed(getDocs(collection(as(uid), comments)));
    await allowed(setDoc(doc(as(uid), `${comments}/${uid}`), comment(uid)));
  }
  for (const uid of ['lead', 'owner', 'outsider']) {
    await denied(getDocs(collection(as(uid), comments)));
    await denied(setDoc(doc(as(uid), `${comments}/${uid}`), comment(uid)));
  }
  await denied(setDoc(doc(as('ali'), `${comments}/fake`), comment('mei')));
  await denied(setDoc(doc(as('ali'), `${comments}/long`), comment('ali', { text: 'x'.repeat(1001) })));
});

test('authors edit or mark their own comments deleted, and a trace stays', async () => {
  await put(path, shared());
  await put(`${comments}/c1`, comment('mei'));
  const edit = { text: 'Better', edited: true, editedAt: now() };
  await denied(updateDoc(doc(as('ali'), `${comments}/c1`), edit));
  await denied(updateDoc(doc(as('mei'), `${comments}/c1`), { ...edit, edited: false }));
  await allowed(updateDoc(doc(as('mei'), `${comments}/c1`), edit));
  await denied(deleteDoc(doc(as('mei'), `${comments}/c1`)));
  await allowed(updateDoc(doc(as('mei'), `${comments}/c1`), { text: '', mentions: [], deleted: true, editedAt: now() }));
  await denied(updateDoc(doc(as('mei'), `${comments}/c1`), edit));
});

test('a decline reason is written only while declining', async () => {
  const before = item({ createdBy: 'lead', pic: 'ali' });
  await put(path, before);
  const after = { picUid: 'lead', assigneeUids: ['lead'], declinedUids: ['ali'], acceptedUids: ['lead'], doneUids: [] };
  const db = as('ali');
  const batch = writeBatch(db);
  batch.update(doc(db, path), { ...after, ...stamp('ali') });
  batch.set(doc(db, `${comments}/d1`), comment('ali', { kind: 'decline' }));
  batch.set(doc(db, `${notices}/n1`), notice('ali', 'lead', 'i1', { kind: 'declined' }));
  batch.set(doc(db, `${history}/a1`), activity('ali', 'i1', { ...before, ...after }, { action: 'decline' }));
  await allowed(batch.commit());
  await denied(setDoc(doc(db, `${comments}/d2`), comment('ali', { kind: 'decline', text: 'And another thing' })));
});

test('notices belong to their recipient', async () => {
  await put(path, shared());
  await put(`${notices}/n1`, notice('mei', 'ali', 'i1'));
  await allowed(getDoc(doc(as('ali'), `${notices}/n1`)));
  await allowed(getDocs(query(collection(as('ali'), notices), where('toUid', '==', 'ali'))));
  await denied(getDoc(doc(as('owner'), `${notices}/n1`)));
  await denied(getDocs(query(collection(as('owner'), notices), where('toUid', '==', 'ali'))));
  await denied(updateDoc(doc(as('ali'), `${notices}/n1`), { text: 'Changed' }));
  await denied(deleteDoc(doc(as('mei'), `${notices}/n1`)));
  await allowed(updateDoc(doc(as('ali'), `${notices}/n1`), { read: true }));
  await allowed(deleteDoc(doc(as('ali'), `${notices}/n1`)));
});

test('a removed person can no longer read old notices', async () => {
  await put(path, item({ createdBy: 'mei', people: ['gone'] }));
  await put(`${notices}/n1`, notice('mei', 'gone', 'i1'));
  await denied(getDoc(doc(as('gone'), `${notices}/n1`)));
  await denied(getDocs(query(collection(as('gone'), notices), where('toUid', '==', 'gone'))));
});

test('notices only go between people involved in the item', async () => {
  await put(path, shared());
  await allowed(setDoc(doc(as('mei'), `${notices}/a`), notice('mei', 'ali', 'i1')));
  await allowed(setDoc(doc(as('ali'), `${notices}/b`), notice('ali', 'mei', 'i1', { kind: 'accepted' })));
  await denied(setDoc(doc(as('siti'), `${notices}/c`), notice('mei', 'ali', 'i1')));
  await denied(setDoc(doc(as('outsider'), `${notices}/d`), notice('outsider', 'ali', 'i1')));
  await denied(setDoc(doc(as('lead'), `${notices}/e`), notice('lead', 'ali', 'i1')));
  await denied(setDoc(doc(as('mei'), `${notices}/f`), notice('mei', 'owner', 'i1', { text: 'Spam' })));
  await denied(setDoc(doc(as('mei'), `${notices}/g`), notice('mei', 'ali', 'no-such-item')));
});

test('history is written with the change it describes, and never altered', async () => {
  const data = item({ createdBy: 'mei' });
  await put(path, data);
  const db = as('mei');
  await denied(setDoc(doc(as('ali'), `${history}/x`), activity('ali', 'i1', data)));
  await denied(setDoc(doc(db, `${history}/x`), activity('ali', 'i1', data)));
  const batch = writeBatch(db);
  batch.update(doc(db, path), { title: 'Renamed', ...stamp('mei') });
  batch.set(doc(db, `${history}/a1`), activity('mei', 'i1', data));
  await allowed(batch.commit());
  const backdated = writeBatch(db);
  backdated.update(doc(db, path), { title: 'Again', ...stamp('mei') });
  backdated.set(doc(db, `${history}/a2`), activity('mei', 'i1', data, { createdAt: at('2020-01-01T00:00:00Z') }));
  await denied(backdated.commit());
  for (const uid of ['mei', 'owner']) {
    await denied(updateDoc(doc(as(uid), `${history}/a1`), { summary: 'Nothing happened' }));
    await denied(deleteDoc(doc(as(uid), `${history}/a1`)));
  }
});

test('history of private items stays private', async () => {
  const hidden = item({ createdBy: 'mei', visibility: 'private' });
  await put(`${history}/a1`, activity('mei', 'i1', hidden));
  await put(`${history}/a2`, activity('mei', 'i2', item({ createdBy: 'mei' })));
  await allowed(getDoc(doc(as('mei'), `${history}/a1`)));
  await denied(getDoc(doc(as('owner'), `${history}/a1`)));
  await allowed(getDoc(doc(as('siti'), `${history}/a2`)));
  await denied(getDoc(doc(as('outsider'), `${history}/a2`)));
  await put(path, hidden);
  const db = as('mei');
  const batch = writeBatch(db);
  batch.update(doc(db, path), { title: 'Secret', ...stamp('mei') });
  batch.set(doc(db, `${history}/a3`), activity('mei', 'i1', hidden, { visibility: 'team' }));
  await denied(batch.commit());
});

test('reminders are personal and only for items you are involved in', async () => {
  await put(path, shared());
  await put(`${org}/items/i2`, item({ createdBy: 'mei' }));
  const reminder = (extra = {}) => ({ orgId: 'org1', offsets: [10, 60], updatedAt: now(), schemaVersion: 1, ...extra });
  const mine = 'kitadesk_users/siti/reminders';
  await allowed(setDoc(doc(as('siti'), `${mine}/i1`), reminder()));
  await allowed(getDocs(collection(as('siti'), mine)));
  await denied(getDocs(collection(as('owner'), mine)));
  await denied(setDoc(doc(as('mei'), `${mine}/i1`), reminder()));
  await denied(setDoc(doc(as('siti'), `${mine}/i2`), reminder()));
  await denied(setDoc(doc(as('siti'), `${mine}/i1`), reminder({ offsets: [7] })));
  await allowed(deleteDoc(doc(as('siti'), `${mine}/i1`)));
});
