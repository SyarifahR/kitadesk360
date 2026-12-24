import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { PermissionInfo } from '@/features/reminders/notifications.types';
import { reminderPlatform } from '@/features/reminders/notifications';
import { usePush } from '@/store/push';
import { useReminders } from '@/store/reminders';
import { useSession } from '@/store/session';

import { addMyDevice, listenToMyNotifySettings, saveMyNotifySettings, sendTestPush } from '../api';
import { PushManager } from '../components/PushManager';
import { pushDevice } from '../device';
import { DEFAULT_SETTINGS, type NotifySettings } from '../logic';
import { NotificationsScreen } from '../screens/NotificationsScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
}));
jest.mock('../api', () => ({
  addMyDevice: jest.fn(() => Promise.resolve()),
  listenToMyNotifySettings: jest.fn(() => jest.fn()),
  saveMyNotifySettings: jest.fn(() => Promise.resolve()),
  sendTestPush: jest.fn(() => Promise.resolve()),
}));
jest.mock('../device', () => ({ pushDevice: { receives: true, getToken: jest.fn(), post: jest.fn() } }));
jest.mock('@/config/demo', () => ({ isDemoAccount: (email: string) => email === 'demo@kitadesk.example' }));
jest.mock('@/features/reminders/notifications', () => ({
  reminderPlatform: { getPermission: jest.fn(), requestPermission: jest.fn() },
}));

const TOKEN = 'ExponentPushToken[abc]';
const platform = jest.mocked(reminderPlatform);
const device = jest.mocked(pushDevice);
const granted: PermissionInfo = { status: 'granted', canAskAgain: true };
const undecided: PermissionInfo = { status: 'undetermined', canAskAgain: true };

const load = (patch: Partial<NotifySettings> = {}) =>
  act(async () =>
    jest.mocked(listenToMyNotifySettings).mock.calls.at(-1)![2]({ settings: { ...DEFAULT_SETTINGS, ...patch }, tokens: [] }),
  );
const signIn = (email: string) =>
  useSession.setState({ user: { uid: 'u1', email, emailVerified: true }, org: { id: 'org1' } as never });

beforeEach(() => {
  jest.clearAllMocks();
  platform.getPermission.mockResolvedValue(granted);
  platform.requestPermission.mockResolvedValue(granted);
  device.getToken.mockResolvedValue({ status: 'ready', token: TOKEN });
  usePush.setState({ device: null, registered: null, openItemId: null });
  useReminders.setState({ asked: false, permission: null });
  signIn('u1@example.com');
});

describe('NotificationsScreen', () => {
  it('starts on all comments and saves another choice', async () => {
    await render(<NotificationsScreen />);
    await load();
    expect(screen.getByRole('radio', { name: /^All comments/ })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: /^Only when someone mentions me\. Only comments/ }));
    expect(saveMyNotifySettings).toHaveBeenCalledWith('org1', 'u1', { comments: 'mentions' });
    expect(screen.getByRole('radio', { name: /^Only when someone mentions me\. Only comments/ })).toBeChecked();
  });

  it('has the same choice for direct messages and the team channel, and a switch for announcements', async () => {
    await render(<NotificationsScreen />);
    await load({ teamChat: 'mentions' });
    expect(screen.getByRole('radio', { name: /^All direct messages/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Only team messages with/ })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: /^Only when they mention me/ }));
    expect(saveMyNotifySettings).toHaveBeenLastCalledWith('org1', 'u1', { direct: 'mentions' });
    await fireEvent.press(screen.getByRole('radio', { name: /^All team messages/ }));
    expect(saveMyNotifySettings).toHaveBeenLastCalledWith('org1', 'u1', { teamChat: 'all' });
    await fireEvent.press(screen.getByRole('switch', { name: 'New announcements' }));
    expect(saveMyNotifySettings).toHaveBeenLastCalledWith('org1', 'u1', { announcements: false });
  });

  it('saves one switch at a time and shows the times only with quiet hours on', async () => {
    await render(<NotificationsScreen />);
    await load();
    expect(screen.queryByRole('button', { name: /^From:/ })).toBeNull();
    await fireEvent.press(screen.getByRole('switch', { name: 'Quiet hours' }));
    expect(saveMyNotifySettings).toHaveBeenLastCalledWith('org1', 'u1', { quietOn: true });
    expect(screen.getByRole('button', { name: 'From: 10:00 PM' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('switch', { name: 'Date and time changes' }));
    expect(saveMyNotifySettings).toHaveBeenLastCalledWith('org1', 'u1', { timeChanges: false });
  });

  it('puts the choice back when it could not be saved', async () => {
    jest.mocked(saveMyNotifySettings).mockRejectedValueOnce(new Error('offline'));
    await render(<NotificationsScreen />);
    await load();
    await fireEvent.press(screen.getByRole('switch', { name: 'New requests' }));
    expect(screen.getByRole('switch', { name: 'New requests' })).toBeChecked();
  });

  it('sends a test to a connected phone, and explains Expo Go', async () => {
    usePush.setState({ device: 'ready', registered: { orgId: 'org1', uid: 'u1', token: TOKEN } });
    await render(<NotificationsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Send a test' }));
    expect(sendTestPush).toHaveBeenCalledWith(TOKEN);
    await act(async () => usePush.setState({ device: 'expoGo', registered: null }));
    expect(screen.getByText('Not available in Expo Go')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send a test' })).toBeNull();
  });
});

describe('PushManager', () => {
  it('connects the phone once notifications are allowed', async () => {
    await render(<PushManager />);
    expect(addMyDevice).toHaveBeenCalledWith('org1', 'u1', TOKEN);
    expect(usePush.getState()).toMatchObject({ device: 'ready', registered: { orgId: 'org1', uid: 'u1', token: TOKEN } });
  });

  it('asks once, and waits for a yes', async () => {
    platform.getPermission.mockResolvedValue(undecided);
    platform.requestPermission.mockResolvedValue(undecided);
    const { unmount } = await render(<PushManager />);
    await unmount();
    await render(<PushManager />);
    expect(platform.requestPermission).toHaveBeenCalledTimes(1);
    expect(device.getToken).not.toHaveBeenCalled();
  });

  it('never connects a demo account, because its login is public', async () => {
    signIn('demo@kitadesk.example');
    await render(<PushManager />);
    expect(device.getToken).not.toHaveBeenCalled();
    expect(addMyDevice).not.toHaveBeenCalled();
  });
});
