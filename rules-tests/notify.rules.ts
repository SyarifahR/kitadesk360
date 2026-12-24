import { test } from 'node:test';

import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, where } from 'firebase/firestore';

import { allowed, denied, item, loadRules, notice, now, org } from './helpers';

const { as, put } = loadRules('notify');
const all = `${org}/notifySettings`;
const token = (name: string) => `ExponentPushToken[${name}]`;
const choices = (extra: object = {}) => ({ updatedAt: now(), schemaVersion: 1, ...extra });
const full = {
  comments: 'mentions',
  assignments: true,
  answers: false,
  timeChanges: true,
  showText: false,
  quietOn: true,
  quietStart: '21:30',
  quietEnd: '07:15',
  tokens: [token('abc-1_X'), token('def')],
};

test('each person saves only their own notification choices', async () => {
  await allowed(setDoc(doc(as('mei'), `${all}/mei`), choices(full)));
  await allowed(setDoc(doc(as('mei'), `${all}/mei`), choices({ comments: 'off' }), { merge: true }));
  await allowed(setDoc(doc(as('ali'), `${all}/ali`), choices({ tokens: [] })));
  for (const uid of ['ali', 'lead', 'owner', 'outsider']) {
    await denied(setDoc(doc(as(uid), `${all}/mei`), choices({ comments: 'all' }), { merge: true }));
    await denied(deleteDoc(doc(as(uid), `${all}/mei`)));
  }
  await denied(setDoc(doc(as('outsider'), `${all}/outsider`), choices(full)));
  await allowed(deleteDoc(doc(as('mei'), `${all}/mei`)));
});

test('broken notification choices are refused', async () => {
  const mine = doc(as('mei'), `${all}/mei`);
  const bad: object[] = [
    { comments: 'some' },
    { answers: 'yes' },
    { quietStart: '24:00' },
    { tokens: 'ExponentPushToken[a]' },
    { tokens: ['https://example.com'] },
    { tokens: [token('a'), 'junk'] },
    { tokens: ['a', 'b', 'c', 'd', 'e', 'f'].map(token) },
    { tokens: [7] },
    { extra: true },
    { schemaVersion: 2 },
  ];
  for (const extra of bad) await denied(setDoc(mine, choices(extra)));
  await allowed(setDoc(mine, choices({ tokens: ['a', 'b', 'c', 'd', 'e'].map(token) })));
});

test('teammates can look one person up to notify them, but nobody can list them', async () => {
  await put(`${all}/mei`, choices(full));
  await put(`${all}/gone`, choices(full));
  await allowed(getDoc(doc(as('ali'), `${all}/mei`)));
  await allowed(getDoc(doc(as('ali'), `${all}/siti`)));
  await denied(getDoc(doc(as('outsider'), `${all}/mei`)));
  await denied(getDoc(doc(as('owner'), `${all}/gone`)));
  await denied(getDocs(collection(as('owner'), all)));
});

test('opening an item finds only my unread notices for it', async () => {
  await put(`${org}/items/i1`, item({ createdBy: 'mei', people: ['ali'] }));
  await put(`${org}/notices/n1`, notice('mei', 'ali', 'i1'));
  const unread = (uid: string, of: string) =>
    query(
      collection(as(uid), `${org}/notices`),
      where('toUid', '==', of),
      where('itemId', '==', 'i1'),
      where('read', '==', false),
      limit(60),
    );
  await allowed(getDocs(unread('ali', 'ali')));
  await denied(getDocs(unread('mei', 'ali')));
});
