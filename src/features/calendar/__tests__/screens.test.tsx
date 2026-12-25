import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { listenToClosedItems, listenToOpenItems, setMyRanks, updateItem } from '@/features/items/api';
import type { Item } from '@/features/items/logic';
import { listenToMembers } from '@/features/organisation/api';
import type { Member, Organisation } from '@/features/organisation/model';
import { useNotice } from '@/store/notice';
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
  updateItem: jest.fn(() => Promise.resolve()),
  setMyRanks: jest.fn(() => Promise.resolve()),
  deleteItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('react-native-worklets', () => ({ scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args) }));
jest.mock('react-native-gesture-handler', () => {
  const { View } = jest.requireActual('react-native');
  return {
    usePanGesture: (config: unknown) => config,
    GestureDetector: ({ gesture, children }: { gesture: unknown; children: React.ReactNode }) => (
      <View testID="drag" {...{ gesture }}>
        {children}
      </View>
    ),
  };
});

type Pan = {
  enabled: boolean;
  onActivate: () => void;
  onUpdate: (e: { translationX: number; translationY: number }) => void;
  onDeactivate: (e: { canceled: boolean }) => void;
};

function panOf(name: RegExp): Pan {
  let node = screen.getByRole('button', { name }).parent;
  while (node && !node.props.gesture) node = node.parent;
  return node?.props.gesture as Pan;
}

async function dragBlock(name: RegExp, dx: number, dy: number, canceled = false) {
  await act(async () => panOf(name).onActivate());
  await act(async () => panOf(name).onUpdate({ translationX: dx, translationY: dy }));
  await act(async () => panOf(name).onDeactivate({ canceled }));
}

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
  salesVisibility: 'team',
  commissionRate: 0, leaderboard: false,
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
  it('asks for the finished items of the month on screen, so past months are never empty', async () => {
    await render(<CalendarScreen />);
    const range = () => jest.mocked(listenToClosedItems).mock.calls.at(-1)![4]!;
    expect(new Date(range().start).toISOString()).toBe('2026-11-29T16:00:00.000Z');
    expect(new Date(range().end).toISOString()).toBe('2027-01-10T16:00:00.000Z');
    for (let i = 0; i < 4; i += 1) await fireEvent.press(screen.getByRole('button', { name: /^Previous/ }));
    expect(new Date(range().end).getTime()).toBeLessThan(Date.UTC(2026, 11, 14));
  });

  it('shows the week with open and done items', async () => {
    await render(<CalendarScreen />);
    expect(screen.getByRole('header', { name: '21 – 27 Dec 2026' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Meeting: Weekly sync, 10:00 AM – 11:00 AM, Aina Rahman/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Appointment: Visit ABC/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Task: Old quote, 4:00 PM, Aina Rahman, Done/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tue 22 Dec 2026, 2 items. Show options' })).toBeTruthy();
  });

  it('asks what to do before opening an item or adding one at the tapped time', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(screen.getByRole('button', { name: /^Appointment: Visit ABC/ }));
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Reschedule' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(screen.getByText('Only the creator and the PIC can reschedule or edit this.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Open' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/item/[id]', params: { id: 'Visit ABC' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Choose a time on Thu 24 Dec 2026' }), { nativeEvent: { locationY: 14.6 * HOUR_HEIGHT, pageY: undefined } });
    expect(router.push).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Add new at 2:30 PM' }));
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
    await fireEvent.press(screen.getByRole('button', { name: 'Wed 23 Dec 2026, 1 item. Show options' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Open day view' }));
    expect(screen.getByRole('header', { name: 'Wed 23 Dec 2026' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Appointment: Visit ABC, 2:00 PM – 3:00 PM, Ben Lim/ })).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Month' }));
    expect(screen.getByRole('header', { name: 'December 2026' })).toBeTruthy();
    expect(screen.getByText('Visit ABC')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tue 22 Dec 2026, 2 items' }));
    expect(screen.getByRole('button', { name: 'Choose Meeting: Weekly sync, 10:00 AM' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add new' }));
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/item/new', params: { date: '2026-12-22' } });
  });

  it('reschedules one of the items on a date, keeping its length', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tue 22 Dec 2026, 2 items. Show options' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Choose Meeting: Weekly sync, 10:00 AM' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Reschedule' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Date: Tue 22 Dec 2026' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Thursday 31 December 2026' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Start: 10:00 AM' }));
    await fireEvent.press(screen.getByRole('button', { name: '2:00 PM' }));
    expect(screen.getByRole('button', { name: 'End: 3:00 PM' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save new time' }));
    const [orgId, before, fields, actor, change, zone] = jest.mocked(updateItem).mock.calls[0];
    expect([orgId, before.id, actor, zone]).toEqual(['org1', 'Weekly sync', 'u1', KL]);
    expect([fields.startAt, fields.endAt]).toEqual([kl('2026-12-31', '14:00'), kl('2026-12-31', '15:00')]);
    expect(change.summary).toBe('Time 22 Dec 10:00 AM → 31 Dec 2:00 PM');
    await waitFor(() => expect(screen.getByRole('header', { name: '28 Dec 2026 – 3 Jan 2027' })).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Save new time' })).toBeNull();
  });

  it('keeps the popup open with a message when saving fails, and writes nothing without a change', async () => {
    await render(<CalendarScreen />);
    const open = async () => {
      await fireEvent.press(screen.getByRole('button', { name: /^Meeting: Weekly sync/ }));
      await fireEvent.press(screen.getByRole('button', { name: 'Reschedule' }));
    };
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Save new time' }));
    expect(updateItem).not.toHaveBeenCalled();
    jest.mocked(updateItem).mockRejectedValueOnce(new Error('offline'));
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Start: 10:00 AM' }));
    await fireEvent.press(screen.getByRole('button', { name: '2:00 PM' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save new time' }));
    expect(updateItem).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Save new time' })).toBeTruthy();
  });

  it('edits, and deletes with undo', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(screen.getByRole('button', { name: /^Meeting: Weekly sync/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/item/edit/[id]', params: { id: 'Weekly sync' } });
    await fireEvent.press(screen.getByRole('button', { name: /^Meeting: Weekly sync/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(usePendingDelete.getState().pending?.item.id).toBe('Weekly sync');
    expect(screen.queryByRole('button', { name: /^Meeting: Weekly sync/ })).toBeNull();
    usePendingDelete.getState().undo();
  });

  it('drags an item to an exact time, keeps its length and offers undo', async () => {
    await render(<CalendarScreen />);
    await dragBlock(/^Meeting: Weekly sync/, 0, HOUR_HEIGHT * (70 / 60));
    const [, , fields, , , zone] = jest.mocked(updateItem).mock.calls[0];
    expect([fields.startAt, fields.endAt, zone]).toEqual([kl('2026-12-22', '11:10'), kl('2026-12-22', '12:10'), KL]);
    expect(screen.getByRole('button', { name: /^Meeting: Weekly sync, 11:10 AM – 12:10 PM/ })).toBeTruthy();
    expect(useNotice.getState().text).toBe('Moved to Tue 22 Dec 2026, 11:10 AM');
    await act(async () => useNotice.getState().undo?.());
    expect(jest.mocked(updateItem).mock.calls[1][2].startAt).toBe(kl('2026-12-22', '10:00'));
  });

  it('puts the item back when a drag is cancelled, not allowed or cannot be saved', async () => {
    await render(<CalendarScreen />);
    expect(panOf(/^Appointment: Visit ABC/).enabled).toBe(false);
    await dragBlock(/^Meeting: Weekly sync/, 0, 200, true);
    await dragBlock(/^Meeting: Weekly sync/, 0, 4);
    expect(updateItem).not.toHaveBeenCalled();
    jest.mocked(updateItem).mockRejectedValueOnce(new Error('offline'));
    await dragBlock(/^Meeting: Weekly sync/, 0, 200);
    expect(screen.getByRole('button', { name: /^Meeting: Weekly sync, 10:00 AM/ })).toBeTruthy();
    expect(useNotice.getState().text).toBeTruthy();
    expect(useNotice.getState().undo).toBeNull();
  });

  it('swaps two items in the same hour and saves it to my own order', async () => {
    const second = item('Client call', { startAt: kl('2026-12-22', '10:10'), endAt: kl('2026-12-22', '10:50') });
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([weekly, second]);
      return jest.fn();
    });
    await render(<CalendarScreen />);
    const column = screen.getByRole('button', { name: 'Choose a time on Mon 21 Dec 2026' }).parent;
    await fireEvent(column as never, 'layout', { nativeEvent: { layout: { width: 100, height: 0, x: 0, y: 0 } } });
    await dragBlock(/^Meeting: Client call/, -50, 0);
    expect(updateItem).not.toHaveBeenCalled();
    const [orgId, [{ item: moved, value }], actor] = jest.mocked(setMyRanks).mock.calls[0];
    expect([orgId, moved.id, actor]).toEqual(['org1', 'Client call', 'u1']);
    expect(value).toBeLessThan(3e13 + weekly.startAt);
    expect(useNotice.getState().text).toBe('Order changed here and in My tasks');
  });

  it('lets me type an exact time for a new item', async () => {
    await render(<CalendarScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Choose a time on Thu 24 Dec 2026' }), { nativeEvent: { locationY: 10.2 * HOUR_HEIGHT, pageY: undefined } });
    await fireEvent.press(screen.getByRole('button', { name: 'Time: 10:00 AM' }));
    expect(screen.getByRole('button', { name: '10:30 AM' })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Time minutes'), '12');
    await fireEvent.press(screen.getByRole('button', { name: 'Set 10:12 AM' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add new at 10:12 AM' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/item/new', params: { date: '2026-12-24', time: '10:12' } });
  });
});
