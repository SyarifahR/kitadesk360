import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { listenToClosedItems, listenToOpenItems } from '@/features/items/api';
import type { Item } from '@/features/items/logic';
import { listenToMembers } from '@/features/organisation/api';
import type { Member, Organisation } from '@/features/organisation/model';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';

import { HOUR_HEIGHT } from '../components/TimeGrid';
import { CalendarScreen } from '../screens/CalendarScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: jest.fn(() => true),
}));
jest.mock('@/features/organisation/api', () => ({ listenToMembers: jest.fn(() => jest.fn()) }));
jest.mock('@/features/items/api', () => ({
  listenToOpenItems: jest.fn(() => jest.fn()),
  listenToClosedItems: jest.fn(() => jest.fn()),
}));

const KL = 'Asia/Kuala_Lumpur';
const kl = (date: string, time: string) => new Date(`${date}T${time}:00+08:00`).getTime();

const org: Organisation = {
  id: 'org1',
  name: 'Acme Sales',
  ownerUid: 'u0',
  joinCode: 'KD-7F3K9Q',
  timeZone: KL,
  currency: 'MYR',
  workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
};

function person(uid: string, fullName: string): Member {
  return { uid, fullName, username: uid, jobTitle: 'Sales Executive', jobTitleOther: null, permission: 'member', photo: null };
}

const team = [person('u1', 'Aina Rahman'), person('u2', 'Ben Lim')];

function item(id: string, patch: Partial<Item>): Item {
  return {
    id,
    type: 'meeting',
    title: id,
    notes: '',
    priority: 'medium',
    status: 'todo',
    startAt: kl('2026-12-22', '10:00'),
    endAt: kl('2026-12-22', '11:00'),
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
    clientPhone: null,
    location: null,
    sortOrder: 0,
    demo: false,
    legacy: false,
    schemaVersion: 4,
    ...patch,
  };
}

const weekly = item('Weekly sync', {});
const visit = item('Visit ABC', { type: 'appointment', assigneeUids: ['u2'], picUid: 'u2', createdBy: 'u2', startAt: kl('2026-12-23', '14:00'), endAt: kl('2026-12-23', '15:00') });
const quote = item('Old quote', { type: 'task', status: 'done', startAt: kl('2026-12-22', '16:00'), endAt: null });

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: kl('2026-12-21', '08:00') });
  useSession.setState({ user: { uid: 'u1', email: 'u1@example.com', emailVerified: true }, org, member: team[0] });
  usePendingDelete.setState({ pending: null, error: null });
  jest.mocked(listenToMembers).mockImplementation((_o, onChange) => {
    onChange(team);
    return jest.fn();
  });
  jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
    onChange([weekly, visit]);
    return jest.fn();
  });
  jest.mocked(listenToClosedItems).mockImplementation((_o, _u, onChange) => {
    onChange([quote]);
    return jest.fn();
  });
});

afterEach(() => jest.useRealTimers());

describe('CalendarScreen', () => {
  it('shows the week with open and done items', async () => {
    await render(<CalendarScreen />);
    expect(screen.getByRole('header', { name: '21 – 27 Dec 2026' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Meeting: Weekly sync, 10:00 AM – 11:00 AM, Aina Rahman/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Appointment: Visit ABC/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Task: Old quote, 4:00 PM, Aina Rahman, Done/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tue 22 Dec 2026, 2 items. Open the day' })).toBeTruthy();
  });

  it('opens an item and adds one at the tapped time', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(screen.getByRole('button', { name: /^Appointment: Visit ABC/ }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/item/[id]', params: { id: 'Visit ABC' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Add an item on Thu 24 Dec 2026' }), { nativeEvent: { locationY: 14.6 * HOUR_HEIGHT, pageY: undefined } });
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/item/new', params: { date: '2026-12-24', time: '14:30' } });
  });

  it('filters to one person', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Show: Everyone' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ben Lim' }));
    expect(screen.getByRole('button', { name: /^Appointment: Visit ABC/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Meeting: Weekly sync/ })).toBeNull();
  });

  it('moves between weeks, opens a day and shows a month with the day list', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByRole('header', { name: '28 Dec 2026 – 3 Jan 2027' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Today' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Wed 23 Dec 2026, 1 item. Open the day' }));
    expect(screen.getByRole('header', { name: 'Wed 23 Dec 2026' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Appointment: Visit ABC, 2:00 PM – 3:00 PM, Ben Lim/ })).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Month' }));
    expect(screen.getByRole('header', { name: 'December 2026' })).toBeTruthy();
    expect(screen.getByText('Visit ABC')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tue 22 Dec 2026, 2 items' }));
    expect(screen.getByText('Weekly sync')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/item/new', params: { date: '2026-12-22' } });
  });
});
