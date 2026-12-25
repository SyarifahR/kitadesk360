import { test } from 'node:test';

import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, updateDoc, where, type Firestore } from 'firebase/firestore';

import { allowed, at, denied, item, loadRules, now, org, stamp } from './helpers';

const { as, anonymous, put } = loadRules('sales');
const PAST = at('2026-12-10T10:00:00+08:00');
const FUTURE = at('2099-01-01T00:00:00+08:00');

const client = (uid: string, extra: object = {}) => ({
  name: 'Dr Melati',
  company: 'Melati Clinic',
  phone: '012-000 0102',
  email: 'melati@clinic.example',
  notes: '',
  createdBy: uid,
  updatedBy: uid,
  createdAt: now(),
  updatedAt: now(),
  schemaVersion: 1,
  ...extra,
});

const deal = (uid: string, extra: object = {}) => ({
  name: 'Waiting area chairs',
  clientId: 'c1',
  clientName: 'Dr Melati',
  value: 1250000,
  stage: 'lead',
  expectedOn: '2026-12-31',
  ownerUid: uid,
  notes: '',
  sortOrder: 0,
  closedAt: null,
  createdBy: uid,
  updatedBy: uid,
  createdAt: now(),
  updatedAt: now(),
  schemaVersion: 1,
  ...extra,
});

const numbers = { revenue: 5000000, leads: 10, meetings: 12, followUps: 20, deals: 3 };

const target = (uid: string, by: string, extra: object = {}) => ({
  uid,
  month: '2026-12',
  targets: numbers,
  proposal: null,
  updatedBy: by,
  updatedAt: now(),
  schemaVersion: 1,
  ...extra,
});

const claim = (uid: string, extra: object = {}) => ({
  uid,
  category: 'petrol',
  amount: 4550,
  day: '2026-12-18',
  clientId: null,
  clientName: null,
  notes: '',
  status: 'submitted',
  decidedBy: null,
  decidedAt: null,
  reason: null,
  updatedBy: uid,
  createdAt: now(),
  updatedAt: now(),
  schemaVersion: 1,
  ...extra,
});

const decision = (uid: string, status: string, extra: object = {}) => ({ status, decidedBy: uid, decidedAt: now(), reason: null, ...stamp(uid), ...extra });
const ref = (db: Firestore, path: string) => doc(db, `${org}/${path}`);
const restrict = async () => {
  await updateDoc(doc(as('owner'), org), { salesVisibility: 'leaders', updatedAt: now() });
};

test('everyone in the team shares one clients list, nobody outside can read it', async () => {
  await allowed(setDoc(ref(as('mei'), 'clients/c1'), client('mei')));
  await allowed(getDocs(query(collection(as('ali'), `${org}/clients`), limit(300))));
  await allowed(setDoc(ref(as('ali'), 'clients/c2'), client('ali', { company: null, phone: null, email: null })));
  for (const db of [as('outsider'), as('newcomer'), anonymous()]) {
    await denied(getDocs(collection(db, `${org}/clients`)));
    await denied(getDoc(ref(db, 'clients/c1')));
  }
  await denied(setDoc(ref(as('outsider'), 'clients/c3'), client('outsider')));
});

test('a client is edited or deleted by the person who added it, a Leader or the Owner', async () => {
  await put(`${org}/clients/c1`, client('mei'));
  await denied(updateDoc(ref(as('ali'), 'clients/c1'), { phone: '1', ...stamp('ali') }));
  await denied(deleteDoc(ref(as('ali'), 'clients/c1')));
  await allowed(updateDoc(ref(as('mei'), 'clients/c1'), { phone: '013-000 0000', ...stamp('mei') }));
  await allowed(updateDoc(ref(as('lead'), 'clients/c1'), { notes: 'VIP', ...stamp('lead') }));
  await denied(updateDoc(ref(as('lead'), 'clients/c1'), { createdBy: 'lead', ...stamp('lead') }));
  await allowed(deleteDoc(ref(as('owner'), 'clients/c1')));
});

test('a client must have valid fields', async () => {
  const db = as('mei');
  for (const wrong of [{ name: '' }, { name: 'x'.repeat(101) }, { phone: 'x'.repeat(31) }, { notes: 'x'.repeat(1001) }, { extra: 1 }, { createdBy: 'ali' }, { createdAt: PAST }, { schemaVersion: 2 }]) {
    await denied(setDoc(ref(db, 'clients/c9'), client('mei', wrong)));
  }
});

test('an item can point to a client, and items without one still work', async () => {
  await allowed(setDoc(ref(as('mei'), 'items/i1'), item({ createdBy: 'mei', clientId: 'c1', clientName: 'Dr Melati' })));
  await allowed(setDoc(ref(as('mei'), 'items/i2'), item({ createdBy: 'mei' })));
  await allowed(updateDoc(ref(as('mei'), 'items/i2'), { clientId: 'c1', ...stamp('mei') }));
  await allowed(updateDoc(ref(as('mei'), 'items/i2'), { clientId: null, ...stamp('mei') }));
  await denied(updateDoc(ref(as('mei'), 'items/i2'), { clientId: 'x'.repeat(41), ...stamp('mei') }));
  await denied(updateDoc(ref(as('ali'), 'items/i2'), { clientId: 'c1', ...stamp('ali') }));
});

test('everyone sees all deals until the Owner limits them', async () => {
  await put(`${org}/deals/d1`, deal('mei'));
  await put(`${org}/deals/d2`, deal('ali', { stage: 'won', closedAt: PAST }));
  const open = (db: Firestore) => query(collection(db, `${org}/deals`), where('stage', 'in', ['lead', 'contacted', 'proposal', 'negotiation']), limit(300));
  const closed = (db: Firestore) => query(collection(db, `${org}/deals`), where('closedAt', '>=', at('2026-12-01T00:00:00+08:00')), limit(300));
  const own = (db: Firestore, uid: string) => query(collection(db, `${org}/deals`), where('ownerUid', '==', uid), limit(300));
  await allowed(getDocs(open(as('siti'))));
  await allowed(getDocs(closed(as('siti'))));
  await denied(getDocs(open(as('outsider'))));
  await restrict();
  await denied(getDocs(open(as('siti'))));
  await denied(getDocs(closed(as('siti'))));
  await denied(getDoc(ref(as('siti'), 'deals/d1')));
  await denied(getDocs(own(as('siti'), 'mei')));
  await allowed(getDocs(own(as('mei'), 'mei')));
  await allowed(getDoc(ref(as('mei'), 'deals/d1')));
  await allowed(getDocs(open(as('lead'))));
  await allowed(getDocs(closed(as('owner'))));
});

test('members add and change their own deals only; Leaders can work on any deal', async () => {
  await allowed(setDoc(ref(as('mei'), 'deals/d1'), deal('mei')));
  await denied(setDoc(ref(as('mei'), 'deals/d2'), deal('mei', { ownerUid: 'ali' })));
  await allowed(setDoc(ref(as('lead'), 'deals/d3'), deal('lead', { ownerUid: 'ali' })));
  await denied(setDoc(ref(as('lead'), 'deals/d4'), deal('lead', { ownerUid: 'outsider' })));
  await denied(updateDoc(ref(as('ali'), 'deals/d1'), { value: 1, ...stamp('ali') }));
  await denied(deleteDoc(ref(as('ali'), 'deals/d1')));
  await denied(updateDoc(ref(as('mei'), 'deals/d1'), { ownerUid: 'ali', ...stamp('mei') }));
  await allowed(updateDoc(ref(as('mei'), 'deals/d1'), { stage: 'proposal', sortOrder: 4.5, ...stamp('mei') }));
  await allowed(updateDoc(ref(as('lead'), 'deals/d1'), { ownerUid: 'ali', ...stamp('lead') }));
  await denied(updateDoc(ref(as('mei'), 'deals/d1'), { value: 1, ...stamp('mei') }));
  await allowed(deleteDoc(ref(as('ali'), 'deals/d1')));
  await allowed(deleteDoc(ref(as('owner'), 'deals/d3')));
});

test('a closed deal has a closing date that is not in the future, an open one has none', async () => {
  const db = as('mei');
  await put(`${org}/deals/d1`, deal('mei'));
  await denied(updateDoc(ref(db, 'deals/d1'), { stage: 'won', ...stamp('mei') }));
  await denied(updateDoc(ref(db, 'deals/d1'), { stage: 'won', closedAt: FUTURE, ...stamp('mei') }));
  await denied(updateDoc(ref(db, 'deals/d1'), { closedAt: now(), ...stamp('mei') }));
  await allowed(updateDoc(ref(db, 'deals/d1'), { stage: 'won', closedAt: now(), ...stamp('mei') }));
  await denied(updateDoc(ref(db, 'deals/d1'), { stage: 'proposal', ...stamp('mei') }));
  await allowed(updateDoc(ref(db, 'deals/d1'), { stage: 'lost', closedAt: PAST, ...stamp('mei') }));
  await allowed(updateDoc(ref(db, 'deals/d1'), { stage: 'proposal', closedAt: null, ...stamp('mei') }));
});

test('a deal must have valid fields', async () => {
  const db = as('mei');
  for (const wrong of [{ name: '' }, { value: -1 }, { value: 10.5 }, { value: '100' }, { value: 1000000000001 }, { stage: 'maybe' }, { expectedOn: '31/12/2026' }, { expectedOn: '2026-13-01' }, { extra: 1 }, { createdBy: 'ali' }, { updatedBy: 'ali' }]) {
    await denied(setDoc(ref(db, 'deals/d9'), deal('mei', wrong)));
  }
  await allowed(setDoc(ref(db, 'deals/d9'), deal('mei', { clientId: null, clientName: null, expectedOn: null, value: 0 })));
});

test('Leaders set targets, members can only propose their own', async () => {
  await allowed(setDoc(ref(as('lead'), 'kpiTargets/mei_2026-12'), target('mei', 'lead')));
  await denied(updateDoc(ref(as('mei'), 'kpiTargets/mei_2026-12'), { targets: { ...numbers, revenue: 1 }, ...stamp('mei') }));
  await allowed(updateDoc(ref(as('mei'), 'kpiTargets/mei_2026-12'), { proposal: { ...numbers, revenue: 1 }, ...stamp('mei') }));
  await denied(updateDoc(ref(as('ali'), 'kpiTargets/mei_2026-12'), { proposal: numbers, ...stamp('ali') }));
  await allowed(updateDoc(ref(as('owner'), 'kpiTargets/mei_2026-12'), { targets: { ...numbers, revenue: 1 }, proposal: null, ...stamp('owner') }));
  await allowed(setDoc(ref(as('ali'), 'kpiTargets/ali_2026-12'), target('ali', 'ali', { targets: null, proposal: numbers })));
  await denied(setDoc(ref(as('siti'), 'kpiTargets/siti_2026-12'), target('siti', 'siti')));
  await denied(setDoc(ref(as('siti'), 'kpiTargets/ali_2027-01'), target('ali', 'siti', { month: '2027-01', targets: null, proposal: numbers })));
  await denied(setDoc(ref(as('lead'), 'kpiTargets/outsider_2026-12'), target('outsider', 'lead')));
  await denied(deleteDoc(ref(as('mei'), 'kpiTargets/mei_2026-12')));
});

test('a target must match its person and month, with whole numbers', async () => {
  const db = as('lead');
  await denied(setDoc(ref(db, 'kpiTargets/ali_2026-12'), target('mei', 'lead')));
  await denied(setDoc(ref(db, 'kpiTargets/mei_2026-13'), target('mei', 'lead', { month: '2026-13' })));
  for (const wrong of [{ leads: -1 }, { leads: 1.5 }, { meetings: 10001 }, { extra: 1 }]) {
    await denied(setDoc(ref(db, 'kpiTargets/mei_2026-12'), target('mei', 'lead', { targets: { ...numbers, ...wrong } })));
  }
  await denied(setDoc(ref(db, 'kpiTargets/mei_2026-12'), target('mei', 'lead', { targets: { revenue: 1 } })));
});

test('targets follow the same privacy switch as deals', async () => {
  await put(`${org}/kpiTargets/mei_2026-12`, target('mei', 'lead'));
  const month = (db: Firestore) => query(collection(db, `${org}/kpiTargets`), where('month', '==', '2026-12'));
  await allowed(getDocs(month(as('siti'))));
  await denied(getDocs(month(as('outsider'))));
  await restrict();
  await denied(getDocs(month(as('siti'))));
  await denied(getDoc(ref(as('siti'), 'kpiTargets/mei_2026-12')));
  await allowed(getDoc(ref(as('mei'), 'kpiTargets/mei_2026-12')));
  await allowed(getDoc(ref(as('siti'), 'kpiTargets/siti_2026-12')));
  await allowed(getDocs(month(as('lead'))));
});

test('only the Owner changes the sales settings', async () => {
  const change = (uid: string, extra: object) => updateDoc(doc(as(uid), org), { updatedAt: now(), ...extra });
  await allowed(change('owner', { salesVisibility: 'leaders', commissionRate: 2.5, leaderboard: true }));
  await denied(change('lead', { salesVisibility: 'team' }));
  await denied(change('mei', { commissionRate: 50 }));
  for (const wrong of [{ salesVisibility: 'nobody' }, { commissionRate: 101 }, { commissionRate: -1 }, { leaderboard: 'yes' }]) await denied(change('owner', wrong));
});

test('claims are private to the person, Leaders and the Owner', async () => {
  await allowed(setDoc(ref(as('mei'), 'claims/k1'), claim('mei')));
  await allowed(getDocs(query(collection(as('mei'), `${org}/claims`), where('uid', '==', 'mei'))));
  await allowed(getDocs(query(collection(as('lead'), `${org}/claims`), where('day', '>=', '2026-12-01'), limit(300))));
  await denied(getDocs(query(collection(as('ali'), `${org}/claims`), where('uid', '==', 'mei'))));
  await denied(getDocs(collection(as('ali'), `${org}/claims`)));
  await denied(getDoc(ref(as('ali'), 'claims/k1')));
  await denied(getDoc(ref(as('outsider'), 'claims/k1')));
  await denied(setDoc(ref(as('mei'), 'claims/k2'), claim('ali', { updatedBy: 'mei' })));
});

test('nobody approves their own claim, except the Owner', async () => {
  await put(`${org}/claims/k1`, claim('mei'));
  await put(`${org}/claims/k2`, claim('lead'));
  await put(`${org}/claims/k3`, claim('owner'));
  await denied(setDoc(ref(as('mei'), 'claims/k9'), claim('mei', { status: 'approved', decidedBy: 'mei', decidedAt: now() })));
  await denied(updateDoc(ref(as('mei'), 'claims/k1'), decision('mei', 'approved')));
  await denied(updateDoc(ref(as('ali'), 'claims/k1'), decision('ali', 'approved')));
  await denied(updateDoc(ref(as('lead'), 'claims/k2'), decision('lead', 'approved')));
  await denied(updateDoc(ref(as('lead'), 'claims/k1'), decision('lead', 'approved', { amount: 1 })));
  await denied(updateDoc(ref(as('lead'), 'claims/k1'), decision('owner', 'approved', stamp('lead'))));
  await allowed(updateDoc(ref(as('lead'), 'claims/k1'), decision('lead', 'approved')));
  await allowed(updateDoc(ref(as('owner'), 'claims/k2'), decision('owner', 'rejected', { reason: 'No receipt' })));
  await allowed(updateDoc(ref(as('owner'), 'claims/k3'), decision('owner', 'approved')));
});

test('a claim can be changed or deleted until it is approved', async () => {
  await put(`${org}/claims/k1`, claim('mei'));
  await put(`${org}/claims/k2`, claim('mei', { status: 'rejected', decidedBy: 'lead', decidedAt: PAST, reason: 'Wrong amount' }));
  await put(`${org}/claims/k3`, claim('mei', { status: 'approved', decidedBy: 'lead', decidedAt: PAST }));
  const waiting = { status: 'submitted', decidedBy: null, decidedAt: null, reason: null };
  await allowed(updateDoc(ref(as('mei'), 'claims/k1'), { amount: 5000, ...stamp('mei') }));
  await denied(updateDoc(ref(as('mei'), 'claims/k2'), { amount: 5000, ...stamp('mei') }));
  await allowed(updateDoc(ref(as('mei'), 'claims/k2'), { amount: 5000, ...waiting, ...stamp('mei') }));
  await denied(updateDoc(ref(as('mei'), 'claims/k3'), { amount: 5000, ...waiting, ...stamp('mei') }));
  await denied(deleteDoc(ref(as('mei'), 'claims/k3')));
  await denied(deleteDoc(ref(as('owner'), 'claims/k3')));
  await denied(deleteDoc(ref(as('ali'), 'claims/k1')));
  await allowed(deleteDoc(ref(as('mei'), 'claims/k1')));
  await allowed(deleteDoc(doc(as('owner', 'head@kitadesk.example'), `${org}/claims/k3`)));
});

test('a claim must have valid fields', async () => {
  const db = as('mei');
  for (const wrong of [{ category: 'holiday' }, { amount: 0 }, { amount: 1.5 }, { day: '18-12-2026' }, { notes: 'x'.repeat(501) }, { reason: 'early' }, { extra: 1 }]) {
    await denied(setDoc(ref(db, 'claims/k9'), claim('mei', wrong)));
  }
});

test('KPI counts read one month of finished team items and new deals', async () => {
  const start = new Date('2026-12-01T00:00:00+08:00');
  const end = new Date('2027-01-01T00:00:00+08:00');
  const done = (db: Firestore, ...parts: ReturnType<typeof where>[]) =>
    query(collection(db, `${org}/items`), ...parts, where('status', '==', 'done'), where('startAt', '>=', start), where('startAt', '<', end));
  await allowed(getDocs(done(as('mei'), where('visibility', '==', 'team'))));
  await denied(getDocs(done(as('mei'))));
  const created = (db: Firestore) => query(collection(db, `${org}/deals`), where('createdAt', '>=', start), where('createdAt', '<', end));
  await allowed(getDocs(created(as('mei'))));
});

test('a member learns that a deal or claim is gone, others learn nothing', async () => {
  for (const path of ['deals/gone', 'claims/gone', 'items/gone']) {
    await allowed(getDoc(ref(as('ali'), path)));
    await denied(getDoc(ref(as('outsider'), path)));
    await denied(getDoc(ref(anonymous(), path)));
  }
});
