import { test } from 'node:test';

import {
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { activity, allowed, at, comment, denied, item, member, notice, now, org, stamp, loadRules } from './helpers';

const { as, anonymous, put } = loadRules('items');
const items = `${org}/items`;
const path = `${items}/i1`;

const shared = () => item({ createdBy: 'mei', pic: 'ali', people: ['siti', 'mei'], accepted: ['mei', 'ali', 'siti'] });

test('team items are readable by members only', async () => {
  await put(path, item({ createdBy: 'mei' }));
  await allowed(getDoc(doc(as('siti'), path)));
  await denied(getDoc(doc(as('outsider'), path)));
  await denied(getDoc(doc(anonymous(), path)));
  await allowed(getDocs(query(collection(as('siti'), items), where('visibility', '==', 'team'))));
  await denied(getDocs(query(collection(as('outsider'), items), where('visibility', '==', 'team'))));
});

test('private and chosen-people items stay hidden, even from the Owner', async () => {
  await put(path, item({ createdBy: 'mei', visibility: 'private' }));
  await put(`${items}/i2`, item({ createdBy: 'mei', visibility: 'people', viewers: ['siti'] }));
  await allowed(getDoc(doc(as('mei'), path)));
  await denied(getDoc(doc(as('owner'), path)));
  await allowed(getDoc(doc(as('siti'), `${items}/i2`)));
  await denied(getDoc(doc(as('owner'), `${items}/i2`)));
  await denied(getDocs(collection(as('owner'), items)));
  await allowed(getDocs(query(collection(as('siti'), items), where('viewerUids', 'array-contains', 'siti'))));
  await denied(getDocs(query(collection(as('owner'), items), where('viewerUids', 'array-contains', 'siti'))));
});

test('members create items only with themselves in charge, leaders for anyone', async () => {
  await allowed(setDoc(doc(as('mei'), `${items}/a`), item({ createdBy: 'mei', people: ['ali'] })));
  await denied(setDoc(doc(as('mei'), `${items}/b`), item({ createdBy: 'mei', pic: 'ali' })));
  await allowed(setDoc(doc(as('lead'), `${items}/c`), item({ createdBy: 'lead', pic: 'ali' })));
  await allowed(setDoc(doc(as('owner'), `${items}/d`), item({ createdBy: 'owner', pic: 'lead' })));
  await denied(setDoc(doc(as('outsider'), `${items}/e`), item({ createdBy: 'outsider' })));
});

test('a new item cannot pretend that others accepted, or come from someone else', async () => {
  const refused = [
    item({ createdBy: 'lead', pic: 'ali', accepted: ['ali'] }),
    item({ createdBy: 'mei' }),
    item({ createdBy: 'lead', doneUids: ['lead'] }),
    item({ createdBy: 'lead', rankBy: { lead: 1 } }),
    item({ createdBy: 'lead', declinedUids: ['ali'] }),
    item({ createdBy: 'lead', createdAt: at('2020-01-01T00:00:00Z') }),
    item({ createdBy: 'lead', updatedAt: at('2020-01-01T00:00:00Z') }),
  ];
  for (const [n, data] of refused.entries()) await denied(setDoc(doc(as('lead'), `${items}/n${n}`), data));
});

test('item fields are checked for name, type and length', async () => {
  const refused = [
    { title: '' },
    { title: 'x'.repeat(101) },
    { notes: 'x'.repeat(2001) },
    { type: 'party' },
    { priority: 'huge' },
    { status: 'open' },
    { startAt: 'tomorrow' },
    { type: 'meeting', endAt: null },
    { type: 'meeting', endAt: at('2026-12-22T08:00:00+08:00') },
    { visibility: 'world' },
    { sortOrder: 'first' },
    { surprise: true },
    { schemaVersion: 3 },
  ];
  for (const [n, extra] of refused.entries()) {
    await denied(setDoc(doc(as('mei'), `${items}/n${n}`), item({ createdBy: 'mei', ...extra })));
  }
  const missing: Record<string, unknown> = item({ createdBy: 'mei' });
  delete missing.notes;
  await denied(setDoc(doc(as('mei'), `${items}/missing`), missing));
  await denied(setDoc(doc(as('mei'), `${items}/leak`), item({ createdBy: 'mei', people: ['ali'], visibility: 'private' })));
});

test('a full item with 50 people saves together with its history entry and notices', async () => {
  const crowd = Array.from({ length: 49 }, (_, n) => `person${n}`);
  const data = item({ createdBy: 'mei', people: crowd, viewers: Array.from({ length: 30 }, (_, n) => `viewer${n}`) });
  const db = as('mei');
  const batch = writeBatch(db);
  batch.set(doc(db, path), data);
  batch.set(doc(db, `${org}/activity/a1`), activity('mei', 'i1', data, { action: 'create' }));
  crowd.forEach((uid, n) => batch.set(doc(db, `${org}/notices/n${n}`), notice('mei', uid, 'i1')));
  await allowed(batch.commit());
});

test('only the creator and the accepted PIC edit the details', async () => {
  await put(path, shared());
  await allowed(updateDoc(doc(as('mei'), path), { title: 'New title', ...stamp('mei') }));
  await allowed(updateDoc(doc(as('ali'), path), { title: 'PIC title', ...stamp('ali') }));
  for (const uid of ['siti', 'lead', 'owner']) await denied(updateDoc(doc(as(uid), path), { title: 'Mine now', ...stamp(uid) }));
  await denied(updateDoc(doc(as('mei'), path), { title: 'Not signed', ...stamp('ali') }));
});

test('a PIC who has not accepted cannot edit or change the status', async () => {
  await put(path, item({ createdBy: 'lead', pic: 'ali' }));
  await denied(updateDoc(doc(as('ali'), path), { title: 'Early', ...stamp('ali') }));
  await denied(updateDoc(doc(as('ali'), path), { status: 'done', ...stamp('ali') }));
  await allowed(updateDoc(doc(as('ali'), path), { acceptedUids: arrayUnion('ali'), ...stamp('ali') }));
  await allowed(updateDoc(doc(as('ali'), path), { status: 'done', ...stamp('ali') }));
});

test('only the PIC changes the status', async () => {
  await put(path, shared());
  for (const uid of ['mei', 'siti', 'lead', 'owner']) await denied(updateDoc(doc(as(uid), path), { status: 'done', ...stamp(uid) }));
  await allowed(updateDoc(doc(as('ali'), path), { status: 'in_progress', ...stamp('ali') }));
});

test('only the creator changes the people and the visibility', async () => {
  await put(path, shared());
  await denied(updateDoc(doc(as('ali'), path), { visibility: 'people', ...stamp('ali') }));
  await denied(updateDoc(doc(as('ali'), path), { viewerUids: arrayUnion('lead'), ...stamp('ali') }));
  await denied(updateDoc(doc(as('ali'), path), { picUid: 'siti', ...stamp('ali') }));
  await allowed(updateDoc(doc(as('mei'), path), { visibility: 'people', viewerUids: arrayUnion('lead'), ...stamp('mei') }));
  await allowed(updateDoc(doc(as('mei'), path), { picUid: 'mei', ...stamp('mei') }));
  await denied(updateDoc(doc(as('mei'), path), { picUid: 'siti', ...stamp('mei') }));
  await denied(updateDoc(doc(as('mei'), path), { createdBy: 'ali', ...stamp('mei') }));
});

test('nobody accepts, ticks or ranks for someone else', async () => {
  await put(path, item({ createdBy: 'mei', pic: 'ali', people: ['siti', 'mei'], accepted: ['mei', 'ali'] }));
  await denied(updateDoc(doc(as('mei'), path), { acceptedUids: arrayUnion('siti'), ...stamp('mei') }));
  await denied(updateDoc(doc(as('ali'), path), { acceptedUids: arrayUnion('siti'), ...stamp('ali') }));
  await denied(updateDoc(doc(as('lead'), path), { acceptedUids: arrayUnion('lead'), ...stamp('lead') }));
  await denied(updateDoc(doc(as('siti'), path), { doneUids: arrayUnion('siti'), ...stamp('siti') }));
  await denied(updateDoc(doc(as('siti'), path), { 'rankBy.siti': 5, ...stamp('siti') }));
  await allowed(updateDoc(doc(as('siti'), path), { acceptedUids: arrayUnion('siti'), ...stamp('siti') }));
  await allowed(updateDoc(doc(as('siti'), path), { doneUids: arrayUnion('siti'), ...stamp('siti') }));
  await allowed(updateDoc(doc(as('siti'), path), { 'rankBy.siti': 5, ...stamp('siti') }));
  await denied(updateDoc(doc(as('siti'), path), { 'rankBy.ali': 1, ...stamp('siti') }));
  await denied(updateDoc(doc(as('ali'), path), { 'rankBy.siti': 1, ...stamp('ali') }));
  await denied(updateDoc(doc(as('siti'), path), { doneUids: arrayUnion('ali'), ...stamp('siti') }));
  await allowed(updateDoc(doc(as('siti'), path), { 'rankBy.siti': deleteField(), ...stamp('siti') }));
});

test('a personal order must be a number', async () => {
  await put(path, shared());
  await denied(updateDoc(doc(as('siti'), path), { 'rankBy.siti': 'x'.repeat(5000), ...stamp('siti') }));
  await denied(updateDoc(doc(as('ali'), path), { 'rankBy.ali': { big: true }, ...stamp('ali') }));
  await denied(updateDoc(doc(as('mei'), path), { 'rankBy.mei': 'first', ...stamp('mei') }));
  await allowed(updateDoc(doc(as('mei'), path), { 'rankBy.mei': 1024.5, ...stamp('mei') }));
});

test('only the creator deletes an item while they are in the team', async () => {
  await put(path, shared());
  for (const uid of ['ali', 'siti', 'lead', 'owner', 'outsider']) await denied(deleteDoc(doc(as(uid), path)));
  await allowed(deleteDoc(doc(as('mei'), path)));
});

test('the id of a deleted item cannot be used again to read its old comments', async () => {
  const gone = { deletedBy: 'mei', deletedAt: now() };
  const marker = `${org}/deletedItems/i1`;
  await put(path, shared());
  await put(`${path}/comments/c1`, comment('mei'));
  await denied(setDoc(doc(as('mei'), marker), gone));
  const removed = (uid: string, mark: object = gone) => {
    const batch = writeBatch(as(uid));
    batch.delete(doc(as(uid), path));
    batch.set(doc(as(uid), marker), mark);
    return batch.commit();
  };
  await denied(removed('ali', { ...gone, deletedBy: 'ali' }));
  await denied(removed('mei', { ...gone, deletedBy: 'ali' }));
  await allowed(removed('mei'));
  await denied(setDoc(doc(as('siti'), path), item({ createdBy: 'siti' })));
  await denied(setDoc(doc(as('siti'), `${org}/deletedItems/i2`), { ...gone, deletedBy: 'siti' }));
  for (const uid of ['mei', 'owner']) await denied(getDoc(doc(as(uid), marker)));
  await denied(deleteDoc(doc(as('mei'), marker)));
  await allowed(setDoc(doc(as('siti'), `${items}/fresh`), item({ createdBy: 'siti' })));
});

test('the Owner can delete a visible item left behind by someone who is no longer in the team', async () => {
  const left = item({ createdBy: 'gone', people: ['ali'] });
  await put(path, left);
  await put(`${items}/hidden`, item({ createdBy: 'gone', visibility: 'private' }));
  await put(`${items}/chosen`, item({ createdBy: 'gone', people: ['owner'], visibility: 'people' }));
  for (const uid of ['ali', 'lead', 'outsider', 'gone']) await denied(deleteDoc(doc(as(uid), path)));
  await denied(deleteDoc(doc(as('owner'), `${items}/hidden`)));
  await allowed(deleteDoc(doc(as('owner'), `${items}/chosen`)));
  const db = as('owner');
  const batch = writeBatch(db);
  batch.delete(doc(db, path));
  batch.set(doc(db, `${org}/activity/a1`), activity('owner', 'i1', left, { action: 'delete' }));
  await allowed(batch.commit());
});

test('a person who was removed loses access until they join again', async () => {
  await put(path, item({ createdBy: 'gone' }));
  await denied(getDoc(doc(as('gone'), path)));
  await denied(updateDoc(doc(as('gone'), path), { title: 'Back door', ...stamp('gone') }));
  await put(`${org}/members/gone`, member('gone', 'member'));
  await allowed(getDoc(doc(as('gone'), path)));
});

test('declining removes only yourself and hands the item back to the creator', async () => {
  await put(path, item({ createdBy: 'lead', pic: 'ali', people: ['siti'] }));
  const declined = { picUid: 'lead', assigneeUids: ['siti', 'lead'], declinedUids: ['ali'], acceptedUids: ['lead'], doneUids: [] };
  await denied(updateDoc(doc(as('siti'), path), { ...declined, ...stamp('siti') }));
  await denied(updateDoc(doc(as('ali'), path), { ...declined, assigneeUids: ['lead'], ...stamp('ali') }));
  await allowed(updateDoc(doc(as('ali'), path), { ...declined, ...stamp('ali') }));
});
