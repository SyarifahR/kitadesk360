import { getDoc, setDoc } from 'firebase/firestore';

import { usePush } from '@/store/push';
import { useSession } from '@/store/session';

import { addMyDevice, forgetThisPhone, loadNotifyRecords, pushNotices } from '../api';
import { pushDevice } from '../device';
import type { Outgoing } from '../logic';

jest.mock('firebase/firestore', () => ({
  doc: jest.fn((_db: unknown, ...path: string[]) => path.join('/')),
  getDoc: jest.fn(),
  setDoc: jest.fn(() => Promise.resolve()),
  onSnapshot: jest.fn(),
  serverTimestamp: jest.fn(() => 'now'),
}));
jest.mock('@/lib/firebase', () => ({ getFirebase: () => ({ db: {} }) }));
jest.mock('../device', () => ({ pushDevice: { receives: true, getToken: jest.fn(), post: jest.fn(() => Promise.resolve()) } }));

const token = (name: string) => `ExponentPushToken[${name}]`;
const saved: Record<string, object | undefined> = {};
const notice = (toUid: string): Outgoing => ({ kind: 'comment', topic: 'comment', toUid, itemId: 'i1', itemTitle: 'Sales review', text: 'Hi' });
const posted = () => jest.mocked(pushDevice.post).mock.calls.flatMap(([body]) => JSON.parse(body) as { to: string; title: string }[]);

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(getDoc).mockImplementation((async (path: unknown) => {
    const uid = String(path).split('/').at(-1)!;
    if (uid.startsWith('denied')) throw new Error('permission-denied');
    return { data: () => saved[uid] };
  }) as never);
  useSession.setState({ member: { fullName: 'Aisha' } as never, org: { id: 'org1', timeZone: 'Asia/Kuala_Lumpur' } as never });
});

it('sends to the phones of people who want it', async () => {
  Object.assign(saved, { a1: { tokens: [token('a')] }, a2: { tokens: [token('b')], comments: 'mentions' } });
  await pushNotices('org1', [notice('a1'), notice('a2'), notice('a3')]);
  expect(posted()).toEqual([expect.objectContaining({ to: token('a'), title: 'Aisha commented on Sales review' })]);
});

it('carries on with the default choices when someone cannot be read', async () => {
  const records = await loadNotifyRecords('org1', ['denied1']);
  expect(records.get('denied1')).toMatchObject({ settings: { comments: 'all' }, tokens: [] });
  await pushNotices('org1', [notice('denied1')]);
  expect(pushDevice.post).not.toHaveBeenCalled();
});

it('adds this phone once and removes only this phone on sign out', async () => {
  saved.b1 = { tokens: [token('old')] };
  await addMyDevice('org1', 'b1', token('old'));
  expect(setDoc).not.toHaveBeenCalled();
  await addMyDevice('org1', 'b1', token('new'));
  expect(setDoc).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ tokens: [token('old'), token('new')] }), { merge: true });
  saved.b1 = { tokens: [token('old'), token('new')] };
  usePush.setState({ device: 'ready', registered: { orgId: 'org1', uid: 'b1', token: token('new') } });
  await forgetThisPhone();
  expect(setDoc).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ tokens: [token('old')] }), { merge: true });
  expect(usePush.getState()).toMatchObject({ device: null, registered: null });
});
