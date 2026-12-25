import { fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { listenToClosedDeals, listenToNewDeals, listenToOpenDeals } from '@/features/deals/api';
import type { Deal } from '@/features/deals/logic';
import { listenToDoneTeamItems, listenToOpenItems } from '@/features/items/api';
import type { Item } from '@/features/items/logic';
import { listenToTargets } from '@/features/kpi/api';
import { useSession } from '@/store/session';

import { AskBar } from '../components/AskBar';
import { AskScreen } from '../screens/AskScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('@/features/kpi/api', () => ({ listenToTargets: jest.fn() }));
jest.mock('@/features/deals/api', () => ({ listenToClosedDeals: jest.fn(), listenToNewDeals: jest.fn(), listenToOpenDeals: jest.fn() }));
jest.mock('@/features/items/api', () => ({ listenToDoneTeamItems: jest.fn(), listenToOpenItems: jest.fn() }));
jest.mock('@/features/organisation/useMembers', () => {
  const members = [
    { uid: 'me', fullName: 'Aisyah Karim', permission: 'member', photo: null },
    { uid: 'ben', fullName: 'Ben Lim', permission: 'member', photo: null },
  ];
  const state = { members, byUid: new Map(members.map((m) => [m.uid, m])), error: false };
  return { useMembers: () => state };
});

const NOW = Date.parse('2026-12-24T10:00:00+08:00');
const late = { id: 'd1', name: 'Stools', stage: 'proposal', value: 820000, ownerUid: 'ben', clientName: null, expectedOn: '2026-12-01', closedAt: null, createdAt: NOW } as unknown as Deal;
const call = {
  id: 'i1', type: 'task', title: 'Call Hijau Cafe', status: 'todo', priority: 'high', startAt: NOW - 86_400_000, endAt: null, picUid: 'ben',
  assigneeUids: ['ben'], acceptedUids: ['ben'], doneUids: [], clientName: null, legacy: false,
} as unknown as Item;

function signIn(org: object = {}) {
  useSession.setState({
    user: { uid: 'me', email: 'me@x.test', emailVerified: true },
    org: {
      id: 'org1', name: 'Acme', timeZone: 'Asia/Kuala_Lumpur', currency: 'MYR',
      workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
      salesVisibility: 'team', commissionRate: 0, leaderboard: false, ...org,
    } as never,
    member: { uid: 'me', permission: 'member', fullName: 'Aisyah Karim' } as never,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onItems) => {
    onItems([call]);
    return jest.fn();
  });
  jest.mocked(listenToOpenDeals).mockImplementation((_o, only, onChange) => {
    onChange([late].filter((d) => !only || d.ownerUid === only));
    return jest.fn();
  });
  for (const listen of [listenToClosedDeals, listenToNewDeals]) {
    jest.mocked(listen).mockImplementation((_o, _u, _r, onChange) => {
      onChange([]);
      return jest.fn();
    });
  }
  jest.mocked(listenToDoneTeamItems).mockImplementation((_o, _r, onChange) => {
    onChange([]);
    return jest.fn();
  });
  jest.mocked(listenToTargets).mockImplementation((_o, _m, _u, onChange) => {
    onChange([]);
    return jest.fn();
  });
  signIn();
});

it('answers a tapped question and opens the item', async () => {
  await render(<AskScreen />);
  expect(screen.getByText('Nothing left for today.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: 'What is overdue?' }));
  expect(router.setParams).toHaveBeenCalledWith({ q: 'overdue' });
  expect(screen.getByText('1 item is overdue.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /Call Hijau Cafe/ }));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/item/[id]', params: { id: 'i1' } });
});

it('only loads what the question needs', async () => {
  await render(<AskScreen />);
  expect(listenToOpenItems).toHaveBeenCalledTimes(1);
  expect(listenToOpenDeals).not.toHaveBeenCalled();
  expect(listenToTargets).not.toHaveBeenCalled();
});

it('opens a tapped person or stage as its own page, so back returns to the question', async () => {
  await render(<AskScreen />);
  await fireEvent.press(screen.getByRole('radio', { name: 'Who has the most work?' }));
  expect(screen.getByText('Ben Lim has the most work, with 1 open item.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /^Ben Lim, 1 open/ }));
  expect(router.push).toHaveBeenLastCalledWith({ pathname: '/ask', params: { q: 'busy', person: 'ben' } });
  expect(screen.getByText('Ben Lim has the most work, with 1 open item.')).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: 'How are the deals going?' }));
  await fireEvent.press(screen.getByRole('button', { name: /^Proposal/ }));
  expect(router.push).toHaveBeenLastCalledWith({ pathname: '/ask', params: { q: 'deals', stage: 'proposal' } });
});

it('starts with the person, month and stage from its address', async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({ q: 'busy', person: 'ben' });
  const page = await render(<AskScreen />);
  expect(screen.getByText('Ben Lim has 1 open item, 1 overdue.')).toBeTruthy();
  await page.unmount();
  jest.mocked(useLocalSearchParams).mockReturnValue({ q: 'deals', person: 'gone', stage: 'proposal', month: 'x' });
  await render(<AskScreen />);
  expect(screen.getByText(/^1 deal in Proposal, worth/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /^Stools/ }));
  expect(router.push).toHaveBeenLastCalledWith({ pathname: '/deal/[id]', params: { id: 'd1' } });
});

it('shows only my own numbers when the Owner hides the rest', async () => {
  signIn({ salesVisibility: 'leaders' });
  jest.mocked(useLocalSearchParams).mockReturnValue({ q: 'late' });
  await render(<AskScreen />);
  expect(listenToOpenDeals).toHaveBeenCalledWith('org1', 'me', expect.any(Function), expect.any(Function));
  expect(screen.getByText('No deals are late for you.')).toBeTruthy();
  expect(screen.getByText(/so these are your own/)).toBeTruthy();
  expect(screen.queryByText('Everyone')).toBeNull();
});

it('offers months for KPI questions and says when there are no targets', async () => {
  await render(<AskScreen />);
  await fireEvent.press(screen.getByRole('radio', { name: 'Who is behind on KPI?' }));
  expect(screen.getByText('Nobody has targets for December 2026 yet.')).toBeTruthy();
  expect(screen.getByText('December 2026')).toBeTruthy();
});

it('says when the answer could not load', async () => {
  jest.mocked(listenToOpenItems).mockImplementation((_o, _u, _items, onError) => {
    onError(new Error('offline'));
    return jest.fn();
  });
  await render(<AskScreen />);
  expect(screen.getByText('Could not load the answer. Check your connection.')).toBeTruthy();
});

it('opens from Home', async () => {
  await render(<AskBar />);
  await fireEvent.press(screen.getByRole('button', { name: 'Ask about the team' }));
  expect(router.push).toHaveBeenCalledWith('/ask');
});
