import { fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { listenToMembers } from '@/features/organisation/api';
import type { Member, Organisation } from '@/features/organisation/model';
import { useSession } from '@/store/session';

import { loadActivityPage } from '../api';
import { activityDocId, type Activity } from '../logic';
import { HistoryScreen } from '../screens/HistoryScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('@/features/organisation/api', () => ({ listenToMembers: jest.fn(() => jest.fn()) }));
jest.mock('../api', () => ({ loadActivityPage: jest.fn() }));

const KL = 'Asia/Kuala_Lumpur';
const NOW = new Date('2026-12-21T15:00:00+08:00').getTime();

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

function person(uid: string, fullName: string, permission: Member['permission'] = 'member'): Member {
  return { uid, fullName, username: uid, jobTitle: 'Sales Executive', jobTitleOther: null, permission, photo: null };
}

function entry(title: string, minutesAgo: number, patch: Partial<Activity> = {}): Activity {
  const createdAt = NOW - minutesAgo * 60_000;
  return { id: activityDocId(createdAt), actorUid: 'u2', action: 'edit', itemId: title, itemType: 'task', itemTitle: title, visibility: 'team', summary: 'Details updated', createdAt, ...patch };
}

function page(list: Activity[], done = true) {
  return { list, lastId: list.at(-1)?.id ?? null, done };
}

function signIn(permission: Member['permission']) {
  useSession.setState({ user: { uid: 'u1', email: 'u1@example.com', emailVerified: true }, org, member: person('u1', 'Aina Rahman', permission) });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  jest.mocked(listenToMembers).mockImplementation((_o, onChange) => {
    onChange([person('u1', 'Aina Rahman'), person('u2', 'Ben Lim')]);
    return jest.fn();
  });
  signIn('member');
});

describe('HistoryScreen', () => {
  it('lists changes by day, opens the item, and leaves deleted items closed', async () => {
    jest.mocked(loadActivityPage).mockResolvedValue(page([entry('Quote', 5), entry('Old visit', 60 * 24, { action: 'delete' })]));
    await render(<HistoryScreen />);
    expect(await screen.findByRole('header', { name: 'Today' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Yesterday' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Old visit/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ben Lim edited Quote. Details updated. 2:55 PM' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/item/[id]', params: { id: 'Quote' } });
    expect(screen.queryByRole('button', { name: 'Show older changes' })).toBeNull();
    expect(loadActivityPage).toHaveBeenCalledTimes(1);
    expect(loadActivityPage).toHaveBeenCalledWith('org1', { visibility: 'team' }, { person: 'all', type: 'all' }, null);
  });

  it('also reads shared items for a Leader', async () => {
    signIn('manager');
    jest.mocked(loadActivityPage).mockResolvedValue(page([entry('Quote', 5)]));
    await render(<HistoryScreen />);
    await screen.findByText('Quote');
    expect(jest.mocked(loadActivityPage).mock.calls.map((c) => c[1])).toEqual([{ visibility: 'team' }, { viewer: 'u1' }]);
  });

  it('filters by person and clears the filter when nothing matches', async () => {
    jest.mocked(loadActivityPage).mockImplementation(async (_o, _s, filters) => page(filters.person === 'all' ? [entry('Quote', 5)] : []));
    await render(<HistoryScreen />);
    await screen.findByText('Quote');
    await fireEvent.press(screen.getByRole('button', { name: 'By: Everyone' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Me' }));
    expect(await screen.findByText('No changes match these filters')).toBeTruthy();
    expect(loadActivityPage).toHaveBeenLastCalledWith('org1', { visibility: 'team' }, { person: 'u1', type: 'all' }, null);
    await fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('Quote')).toBeTruthy();
  });

  it('loads older changes from where it stopped', async () => {
    const first = entry('Newest', 5);
    jest.mocked(loadActivityPage).mockImplementation(async (_o, _s, _f, after) => (after ? page([entry('Older', 300)]) : page([first], false)));
    jest.mocked(useLocalSearchParams).mockReturnValue({ scope: 'mine' });
    await render(<HistoryScreen />);
    await screen.findByText('Newest');
    await fireEvent.press(screen.getByRole('button', { name: 'Show older changes' }));
    expect(await screen.findByText('Older')).toBeTruthy();
    expect(loadActivityPage).toHaveBeenLastCalledWith('org1', { viewer: 'u1' }, { person: 'all', type: 'all' }, first.id);
  });

  it('reads through entries saved with the old random ids so the newest is not missed', async () => {
    jest.mocked(loadActivityPage).mockImplementation(async (_o, _s, _f, after) =>
      after ? page([entry('Newest', 1, { id: 'zz' })]) : page([entry('Earlier', 90, { id: 'Ab' })], false),
    );
    await render(<HistoryScreen />);
    expect(await screen.findByText('Newest')).toBeTruthy();
    expect(screen.getByText('Earlier')).toBeTruthy();
    expect(loadActivityPage).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Show older changes' })).toBeNull();
  });

  it('keeps the list and says so when older changes cannot load', async () => {
    jest.mocked(loadActivityPage).mockResolvedValueOnce(page([entry('Newest', 5)], false)).mockRejectedValueOnce(new Error('offline'));
    await render(<HistoryScreen />);
    await screen.findByText('Newest');
    await fireEvent.press(screen.getByRole('button', { name: 'Show older changes' }));
    expect(await screen.findByText(/Could not load the history/)).toBeTruthy();
    expect(screen.getByText('Newest')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show older changes' })).toBeTruthy();
  });

  it('says so when it cannot load, and tries again on refresh', async () => {
    jest.mocked(loadActivityPage).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(page([entry('Quote', 5)]));
    await render(<HistoryScreen />);
    expect(await screen.findByText(/Could not load the history/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByText('Quote')).toBeTruthy();
  });
});
