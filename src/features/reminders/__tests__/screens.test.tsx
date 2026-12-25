import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { useTopStrip } from '@/components/topStrip';
import { listenToAllMyReminders, listenToSyncedOpenItems } from '@/features/items/api';
import type { Item, ReminderOffset } from '@/features/items/logic';
import type { Organisation } from '@/features/organisation/model';
import { usePendingDelete } from '@/store/pendingDelete';
import { useReminders } from '@/store/reminders';
import { useSession } from '@/store/session';

import { ReminderHint } from '../components/ReminderHint';
import { ReminderManager } from '../components/ReminderManager';
import { reminderPlatform } from '../notifications';
import type { PermissionInfo } from '../notifications.types';
import { RemindersScreen } from '../screens/RemindersScreen';
import { useClearRemindersOnLeave } from '../useClearOnLeave';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
}));
jest.mock('@/features/items/api', () => ({
  listenToSyncedOpenItems: jest.fn(() => jest.fn()),
  listenToAllMyReminders: jest.fn(() => jest.fn()),
  tidyReminders: jest.fn(() => Promise.resolve()),
}));
jest.mock('../notifications', () => ({
  reminderPlatform: {
    delivery: 'system',
    batteryHint: true,
    getPermission: jest.fn(),
    requestPermission: jest.fn(),
    sync: jest.fn(() => Promise.resolve()),
    clear: jest.fn(() => Promise.resolve()),
    sendTest: jest.fn(() => Promise.resolve()),
    getExactAlarms: jest.fn(),
    requestExactAlarms: jest.fn(),
    subscribeToOpens: jest.fn(() => jest.fn()),
  },
}));

const platform = jest.mocked(reminderPlatform);
const KL = 'Asia/Kuala_Lumpur';
const MIN = 60_000;
const NOW = new Date('2026-12-23T09:55:00+08:00').getTime();
const START = NOW + 5 * MIN;
const granted: PermissionInfo = { status: 'granted', canAskAgain: true };
const undecided: PermissionInfo = { status: 'undetermined', canAskAgain: true };
const blocked: PermissionInfo = { status: 'denied', canAskAgain: false };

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

const item: Item = {
  id: 'i1',
  type: 'meeting',
  title: 'Sales review',
  notes: '',
  priority: 'medium',
  status: 'todo',
  startAt: START,
  endAt: START + 60 * MIN,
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
};

const sendItems = (list: Item[]) => act(async () => jest.mocked(listenToSyncedOpenItems).mock.calls.at(-1)![2](list));
const sendOffsets = (offsets: ReminderOffset[]) =>
  act(async () => jest.mocked(listenToAllMyReminders).mock.calls.at(-1)![2](new Map([['i1', offsets]])));
const syncedKeys = () => platform.sync.mock.calls.map(([list]) => list.map((r) => r.fireKey));

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: NOW });
  platform.getPermission.mockResolvedValue(granted);
  platform.requestPermission.mockResolvedValue(granted);
  platform.getExactAlarms.mockResolvedValue('granted');
  useReminders.setState({ asked: false, dismissed: {}, reminders: null, permission: null, syncRequest: 0 });
  usePendingDelete.setState({ pending: null, error: null });
  useSession.setState({ user: { uid: 'u1', email: 'u1@example.com', emailVerified: true }, org });
});

afterEach(() => jest.useRealTimers());

describe('ReminderManager', () => {
  it('never touches the phone until both lists have really loaded', async () => {
    await render(<ReminderManager />);
    expect(platform.sync).not.toHaveBeenCalled();
    await sendItems([item]);
    expect(platform.sync).not.toHaveBeenCalled();
    await sendOffsets([0]);
    expect(syncedKeys()).toEqual([[`i1:0@${START}`]]);
  });

  it('follows changes: a new time moves it, and a delete waiting for Undo removes it', async () => {
    await render(<ReminderManager />);
    await sendItems([item]);
    await sendOffsets([0]);
    await sendItems([{ ...item, startAt: START + 30 * MIN }]);
    expect(syncedKeys().at(-1)).toEqual([`i1:0@${START + 30 * MIN}`]);
    await act(async () => usePendingDelete.setState({ pending: { item } as never }));
    expect(syncedKeys().at(-1)).toEqual([]);
  });

  it('asks for permission once, only when there is something to remind about', async () => {
    platform.getPermission.mockResolvedValue(undecided);
    platform.requestPermission.mockResolvedValue(undecided);
    const { unmount } = await render(<ReminderManager />);
    await sendItems([item]);
    await sendOffsets([]);
    expect(platform.requestPermission).not.toHaveBeenCalled();
    await sendOffsets([0]);
    expect(platform.requestPermission).toHaveBeenCalledTimes(1);
    await unmount();
    await render(<ReminderManager />);
    await sendItems([item]);
    await sendOffsets([0]);
    expect(platform.requestPermission).toHaveBeenCalledTimes(1);
    expect(platform.sync).not.toHaveBeenCalled();
  });

  it('shows a banner in the app when notifications are not available', async () => {
    platform.getPermission.mockResolvedValue(blocked);
    await render(<ReminderManager />);
    await sendItems([item]);
    await sendOffsets([10]);
    await fireEvent.press(screen.getByRole('button', { name: 'Reminder: Sales review, Starts in 5 min' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/item/[id]', params: { id: 'i1' } });
    expect(screen.queryByText('Sales review')).toBeNull();
    await act(async () => useReminders.setState({ dismissed: {} }));
    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss reminder for Sales review' }));
    expect(screen.queryByText('Sales review')).toBeNull();
  });

  it('tells the page how much room the banner takes, and gives it back afterwards', async () => {
    platform.getPermission.mockResolvedValue(blocked);
    await render(<ReminderManager />);
    await sendItems([item]);
    await sendOffsets([10]);
    expect(useTopStrip.getState().height).toBe(0);
    await fireEvent(screen.getByTestId('reminder-strip'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 104 } } });
    expect(useTopStrip.getState().height).toBe(104);
    await fireEvent.press(screen.getByRole('button', { name: 'Dismiss reminder for Sales review' }));
    expect(useTopStrip.getState().height).toBe(0);
  });

  it('shows no banner when the phone already notifies', async () => {
    await render(<ReminderManager />);
    await sendItems([item]);
    await sendOffsets([10]);
    expect(screen.queryByText('Sales review')).toBeNull();
  });
});

describe('leaving', () => {
  function Leaver({ gate }: { gate: Parameters<typeof useClearRemindersOnLeave>[0] }) {
    useClearRemindersOnLeave(gate);
    return null;
  }

  it('clears the phone on sign out, but not while loading or offline', async () => {
    const { rerender } = await render(<Leaver gate="loading" />);
    await rerender(<Leaver gate="error" />);
    await rerender(<Leaver gate="ready" />);
    expect(platform.clear).not.toHaveBeenCalled();
    await rerender(<Leaver gate="signedOut" />);
    expect(platform.clear).toHaveBeenCalledTimes(1);
  });
});

describe('RemindersScreen', () => {
  it('lists what is coming up and sends a test', async () => {
    useReminders.setState({
      reminders: [{ fireKey: 'i1:0@1', itemId: 'i1', type: 'meeting', title: 'Sales review', body: '', eventAt: START, fireAt: START, expiresAt: START + MIN }],
    });
    await render(<RemindersScreen />);
    expect(await screen.findByText('Notifications are on')).toBeTruthy();
    expect(screen.getByText('Reminds Today, 10:00 AM')).toBeTruthy();
    expect(screen.queryByText('Reminders may arrive late')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Send a test' }));
    expect(screen.getByText(/Test sent/)).toBeTruthy();
  });

  it('offers exact times when the phone may deliver late', async () => {
    platform.getExactAlarms.mockResolvedValue('denied');
    platform.requestExactAlarms.mockResolvedValue('granted');
    await render(<RemindersScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Allow exact times' }));
    expect(screen.queryByText('Reminders may arrive late')).toBeNull();
    expect(useReminders.getState().syncRequest).toBe(1);
  });

  it('asks, or points to the phone settings once blocked', async () => {
    platform.getPermission.mockResolvedValue(undecided);
    const { unmount } = await render(<RemindersScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Allow notifications' }));
    expect(await screen.findByText('Notifications are on')).toBeTruthy();
    await unmount();
    platform.getPermission.mockResolvedValue(blocked);
    await render(<RemindersScreen />);
    expect(await screen.findByRole('button', { name: 'Open settings' })).toBeTruthy();
  });

  it('gives a hint on the item page only while notifications are off', async () => {
    useReminders.setState({ permission: granted });
    await render(<ReminderHint />);
    expect(screen.queryByText(/Notifications are off/)).toBeNull();
    await act(async () => useReminders.setState({ permission: blocked }));
    await fireEvent.press(screen.getByRole('button', { name: 'Turn on' }));
    expect(router.push).toHaveBeenCalledWith('/reminders');
  });
});
