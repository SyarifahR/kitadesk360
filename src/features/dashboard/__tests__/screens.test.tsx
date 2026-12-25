import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { listenToActivity } from '@/features/history/api';
import type { Activity } from '@/features/history/logic';
import { listenToOpenItems, updateItem } from '@/features/items/api';
import type { Item } from '@/features/items/logic';
import { listenToMembers } from '@/features/organisation/api';
import type { Member, Organisation } from '@/features/organisation/model';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';

import { HomeScreen } from '../screens/HomeScreen';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() }, useIsFocused: jest.fn(() => true) }));
jest.mock('@/features/auth/api', () => ({ sendVerification: jest.fn(), refreshEmailVerified: jest.fn() }));
jest.mock('@/features/organisation/api', () => ({
  listenToMembers: jest.fn(() => jest.fn()),
  listenToPendingRequests: jest.fn(() => jest.fn()),
}));
jest.mock('@/features/history/api', () => ({ listenToActivity: jest.fn(() => jest.fn()) }));
jest.mock('@/features/items/api', () => ({
  listenToOpenItems: jest.fn(() => jest.fn()),
  listenToMyNotices: jest.fn(() => jest.fn()),
  updateItem: jest.fn(() => Promise.resolve()),
  setMyDone: jest.fn(() => Promise.resolve()),
}));

const KL = 'Asia/Kuala_Lumpur';
const kl = (date: string, time: string) => new Date(`${date}T${time}:00+08:00`).getTime();
const NOW = kl('2026-12-23', '12:00');

const org: Organisation = {
  id: 'org1',
  name: 'Acme Sales',
  ownerUid: 'u0',
  joinCode: 'KD-7F3K9Q',
  timeZone: KL,
  currency: 'MYR',
  workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
  salesVisibility: 'team',
  commissionRate: 0, leaderboard: false,
};

function person(uid: string, fullName: string): Member {
  return { uid, fullName, username: uid, jobTitle: 'Sales Executive', jobTitleOther: null, permission: 'member', photo: null };
}

const team = [person('u1', 'Aina Rahman'), person('u2', 'Ben Lim')];

function item(id: string, startAt: number, patch: Partial<Item> = {}): Item {
  return {
    id,
    type: 'meeting',
    title: id,
    notes: '',
    priority: 'medium',
    status: 'todo',
    startAt,
    endAt: startAt + 3_600_000,
    assigneeUids: ['u1'],
    visibility: 'team',
    viewerUids: ['u1'],
    declinedUids: [],
    acceptedUids: ['u1'],
    rankBy: {},
    createdBy: 'u1',
    picUid: 'u1',
    doneUids: [],
    clientName: null,
    clientId: null,
    clientPhone: null,
    location: null,
    sortOrder: 0,
    demo: false,
    legacy: false,
    schemaVersion: 4,
    ...patch,
  };
}

const theirs = { assigneeUids: ['u2'], acceptedUids: ['u2'], picUid: 'u2', createdBy: 'u2' };
const items = [
  item('Sales review', kl('2026-12-23', '16:00')),
  item('Send quote', kl('2026-12-21', '10:00')),
  item('Client visit', kl('2026-12-24', '10:00'), { ...theirs, type: 'appointment' }),
  item('Old call', kl('2026-12-22', '10:00'), theirs),
];

const change: Activity = {
  id: 'a1',
  actorUid: 'u2',
  action: 'edit',
  itemId: 'Client visit',
  itemType: 'appointment',
  itemTitle: 'Client visit',
  visibility: 'team',
  summary: 'Priority Low → High',
  createdAt: NOW - 5 * 60_000,
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW });
  useSession.setState({
    user: { uid: 'u1', email: 'u1@example.com', emailVerified: true },
    org,
    member: team[0],
    profile: { uid: 'u1', fullName: 'Aina Rahman' } as never,
  });
  usePendingDelete.setState({ pending: null, error: null });
  jest.mocked(listenToMembers).mockImplementation((_o, onChange) => {
    onChange(team);
    return jest.fn();
  });
  jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
    onChange(items);
    return jest.fn();
  });
  jest.mocked(listenToActivity).mockImplementation((_o, _u, onChange) => {
    onChange([change, { ...change, id: 'a2', action: 'delete', itemTitle: 'Gone item', createdAt: NOW - 60 * 60_000 }]);
    return jest.fn();
  });
});

afterEach(() => jest.useRealTimers());

describe('Home dashboards', () => {
  it('shows my day and opens the matching list from a tile', async () => {
    await render(<HomeScreen />);
    expect(screen.getByRole('button', { name: 'Today: 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'All open: 2' })).toBeTruthy();
    expect(screen.getByText('Overdue from earlier days')).toBeTruthy();
    expect(screen.queryByText('Client visit', { exact: true })).toBeTruthy();
    expect(listenToActivity).toHaveBeenCalledWith('org1', 'u1', expect.any(Function), expect.any(Function));
    await fireEvent.press(screen.getByRole('button', { name: 'Overdue: 1' }));
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/items', params: { scope: 'mine', when: 'overdue', at: String(NOW) } });
  });

  it('ticks an item done from my day', async () => {
    await render(<HomeScreen />);
    await fireEvent.press(screen.getAllByRole('checkbox', { name: 'Mark Sales review done' })[0]);
    expect(jest.mocked(updateItem).mock.calls[0][2].status).toBe('done');
  });

  it('shows the team overview with workload, meetings and activity', async () => {
    await render(<HomeScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Team' }));
    expect(screen.getByRole('button', { name: 'All open: 4' })).toBeTruthy();
    expect(screen.getByLabelText('Wed 23 Dec 2026, today: 1 open')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Aina Rahman (you): 2 open, 1 overdue' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Appointment: Client visit/ })).toBeTruthy();
    expect(listenToActivity).toHaveBeenLastCalledWith('org1', null, expect.any(Function), expect.any(Function));
    await fireEvent.press(screen.getByRole('button', { name: 'Ben Lim edited Client visit. Priority Low → High. 5 min ago' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/item/[id]', params: { id: 'Client visit' } });
    expect(screen.queryByRole('button', { name: /Gone item/ })).toBeNull();
  });

  it('explains empty lists and failed activity', async () => {
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([]);
      return jest.fn();
    });
    let fail: (e: unknown) => void = () => undefined;
    jest.mocked(listenToActivity).mockImplementation((_o, _u, _change, onError) => {
      fail = onError;
      return jest.fn();
    });
    await render(<HomeScreen />);
    expect(screen.getByText('Nothing planned for today.')).toBeTruthy();
    await act(async () => fail(new Error('denied')));
    expect(screen.getByText('Could not load activity. Check your connection.')).toBeTruthy();
  });
});
