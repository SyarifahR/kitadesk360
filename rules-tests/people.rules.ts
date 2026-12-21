import { test } from 'node:test';

import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch } from 'firebase/firestore';

import { allowed, CODE, denied, joinRequest, member, now, org, ORG, organisation, user, loadRules } from './helpers';

const { as, anonymous, put } = loadRules('people');
const users = 'kitadesk_users';
const names = 'kitadesk_usernames';
const codes = 'kitadesk_joinCodes';
const members = `${org}/members`;
const requests = `${org}/joinRequests`;

test('profiles are private to their owner', async () => {
  await allowed(getDoc(doc(as('mei'), `${users}/mei`)));
  await denied(getDoc(doc(as('owner'), `${users}/mei`)));
  await denied(getDocs(collection(as('owner'), users)));
  await denied(getDoc(doc(anonymous(), `${users}/mei`)));
  await denied(updateDoc(doc(as('owner'), `${users}/mei`), { fullName: 'Hacked', updatedAt: now() }));
});

test('sign-up creates the profile and reserves the username together', async () => {
  const db = as('fresh');
  const signUp = (extra: object = {}) => {
    const batch = writeBatch(db);
    batch.set(doc(db, `${names}/fresh`), { uid: 'fresh', createdAt: now() });
    batch.set(doc(db, `${users}/fresh`), user('fresh', extra));
    return batch.commit();
  };
  await denied(setDoc(doc(db, `${users}/fresh`), user('fresh')));
  await denied(setDoc(doc(db, `${users}/fresh`), user('fresh', { username: 'mei' })));
  await denied(signUp({ orgId: ORG }));
  await denied(signUp({ email: 'someone.else@x.test' }));
  await allowed(signUp());
});

test('a new username frees the old one, so nobody can collect names', async () => {
  const db = as('mei');
  const rename = (freeOld: boolean) => {
    const batch = writeBatch(db);
    batch.set(doc(db, `${names}/mei_ling`), { uid: 'mei', createdAt: now() });
    batch.update(doc(db, `${users}/mei`), { username: 'mei_ling', updatedAt: now() });
    batch.update(doc(db, `${members}/mei`), { username: 'mei_ling' });
    if (freeOld) batch.delete(doc(db, `${names}/mei`));
    return batch.commit();
  };
  await denied(rename(false));
  await allowed(rename(true));
  await denied(deleteDoc(doc(db, `${names}/ali`)));
});

test('photos must be small images', async () => {
  const save = (photo: string | null) => {
    const db = as('mei');
    const batch = writeBatch(db);
    batch.update(doc(db, `${users}/mei`), { photo, updatedAt: now() });
    batch.update(doc(db, `${members}/mei`), { photo });
    return batch.commit();
  };
  await allowed(save('data:image/jpeg;base64,QUJD'));
  await denied(save('https://example.com/track.png'));
  await denied(save(`data:image/jpeg;base64,${'A'.repeat(60000)}`));
  await allowed(save(null));
});

test('nobody raises their own permission', async () => {
  for (const uid of ['mei', 'lead']) await denied(updateDoc(doc(as(uid), `${members}/${uid}`), { permission: 'owner' }));
  await denied(updateDoc(doc(as('mei'), `${members}/mei`), { permission: 'manager' }));
  await denied(updateDoc(doc(as('owner'), `${members}/owner`), { permission: 'member' }));
  await denied(setDoc(doc(as('outsider'), `${members}/outsider`), member('outsider', 'owner')));
  await denied(setDoc(doc(as('outsider'), `${members}/outsider`), member('outsider', 'member')));
});

test('only the Owner makes leaders, and never a second Owner', async () => {
  await denied(updateDoc(doc(as('lead'), `${members}/mei`), { permission: 'manager' }));
  await allowed(updateDoc(doc(as('owner'), `${members}/mei`), { permission: 'manager' }));
  await allowed(updateDoc(doc(as('owner'), `${members}/mei`), { permission: 'member' }));
  await denied(updateDoc(doc(as('owner'), `${members}/mei`), { permission: 'owner' }));
  await denied(updateDoc(doc(as('owner'), `${members}/mei`), { fullName: 'Renamed' }));
});

test('leaders remove members only, and the Owner cannot be removed', async () => {
  await denied(deleteDoc(doc(as('mei'), `${members}/ali`)));
  await denied(deleteDoc(doc(as('lead'), `${members}/owner`)));
  await allowed(deleteDoc(doc(as('lead'), `${members}/ali`)));
  await allowed(deleteDoc(doc(as('owner'), `${members}/lead`)));
  await denied(deleteDoc(doc(as('owner'), `${members}/owner`)));
});

function ask(uid: string, extra: object = {}) {
  const db = as(uid);
  const batch = writeBatch(db);
  batch.set(doc(db, `${requests}/${uid}`), joinRequest(uid, extra));
  batch.update(doc(db, `${users}/${uid}`), { pendingOrgId: ORG, updatedAt: now() });
  return batch.commit();
}

function approve(by: string, uid: string, permission = 'member') {
  const db = as(by);
  const batch = writeBatch(db);
  batch.set(doc(db, `${members}/${uid}`), member(uid, permission));
  batch.update(doc(db, `${requests}/${uid}`), { status: 'approved', decidedBy: by, updatedAt: now() });
  return batch.commit();
}

test('joining needs the right code and an approval', async () => {
  await denied(ask('newcomer', { code: 'KD-222222' }));
  await denied(ask('newcomer', { status: 'approved' }));
  await denied(ask('mei'));
  await denied(updateDoc(doc(as('newcomer'), `${users}/newcomer`), { orgId: ORG, updatedAt: now() }));
  await allowed(ask('newcomer'));
  await denied(approve('newcomer', 'newcomer'));
  await denied(approve('mei', 'newcomer'));
  await denied(approve('lead', 'newcomer', 'manager'));
  await denied(getDocs(collection(as('mei'), requests)));
  await allowed(getDocs(collection(as('lead'), requests)));
  await allowed(approve('lead', 'newcomer'));
  await allowed(updateDoc(doc(as('newcomer'), `${users}/newcomer`), { orgId: ORG, pendingOrgId: null, updatedAt: now() }));
});

test('an old approval cannot bring a removed person back', async () => {
  await put(`${requests}/newcomer`, joinRequest('newcomer', { status: 'approved', decidedBy: 'lead' }));
  await denied(setDoc(doc(as('lead'), `${members}/newcomer`), member('newcomer', 'member')));
});

test('only the Owner changes the organisation', async () => {
  await allowed(getDoc(doc(as('mei'), org)));
  await denied(getDoc(doc(as('outsider'), org)));
  for (const uid of ['mei', 'lead']) await denied(updateDoc(doc(as(uid), org), { currency: 'SGD', updatedAt: now() }));
  await allowed(updateDoc(doc(as('owner'), org), { currency: 'SGD', updatedAt: now() }));
  await denied(updateDoc(doc(as('owner'), org), { ownerUid: 'lead', updatedAt: now() }));
  await denied(deleteDoc(doc(as('owner'), org)));
  const hours = { start: '09:00', end: '18:00', days: [6, 7] };
  await allowed(updateDoc(doc(as('owner'), org), { workingHours: hours, updatedAt: now() }));
  await denied(updateDoc(doc(as('owner'), org), { workingHours: { ...hours, days: [0, 'Mon'] }, updatedAt: now() }));
});

test('creating an organisation makes you its Owner, once', async () => {
  const create = (uid: string, code: string) => {
    const db = as(uid);
    const batch = writeBatch(db);
    batch.set(doc(db, 'kitadesk_orgs/org2'), organisation(uid, { joinCode: code }));
    batch.set(doc(db, `${codes}/${code}`), { orgId: 'org2', orgName: 'Test Team', createdAt: now(), schemaVersion: 1 });
    batch.set(doc(db, `kitadesk_orgs/org2/members/${uid}`), member(uid, 'owner'));
    batch.update(doc(db, `${users}/${uid}`), { orgId: 'org2', updatedAt: now() });
    return batch.commit();
  };
  await denied(create('mei', 'KD-AAAAAA'));
  await denied(create('newcomer', CODE));
  await allowed(create('newcomer', 'KD-AAAAAA'));
});

test('join codes and usernames are looked up one at a time, never listed', async () => {
  await allowed(getDoc(doc(as('newcomer'), `${codes}/${CODE}`)));
  await denied(getDocs(collection(as('newcomer'), codes)));
  await denied(getDocs(collection(as('newcomer'), names)));
  await denied(getDoc(doc(anonymous(), `${codes}/${CODE}`)));
  await denied(deleteDoc(doc(as('owner'), `${codes}/${CODE}`)));
});

test('anything not described in the rules is closed', async () => {
  await denied(getDoc(doc(as('owner'), 'kitadesk_other/x')));
  await denied(setDoc(doc(as('owner'), `${org}/channels/x`), { name: 'General' }));
  await denied(setDoc(doc(as('mei'), `${users}/mei/private/settings`), { pushTokens: [] }));
});
