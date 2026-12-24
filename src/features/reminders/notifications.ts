import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';

import { CHAT_CHANNEL, COMMENTS_CHANNEL, linkFrom, NEWS_CHANNEL, staysSilent, UPDATES_CHANNEL } from '@/features/notifications/logic';
import { usePush } from '@/store/push';

import { fireAtOf, type Reminder } from './logic';
import type { ExactAlarmStatus, PermissionInfo, ReminderPlatform } from './notifications.types';

const CHANNEL_ID = 'reminders';
const ID_PREFIX = 'kitadesk:';
const TEST_ID = 'kitadesk-test';
const SCHEDULE_MARGIN_MS = 2000;
export const TEST_DELAY_SECONDS = 5;

function toInfo(response: Notifications.NotificationPermissionsStatus): PermissionInfo {
  const granted = response.granted || response.ios?.status === IosAuthorizationStatus.PROVISIONAL;
  if (granted) return { status: 'granted', canAskAgain: true };
  return { status: response.canAskAgain ? 'undetermined' : 'denied', canAskAgain: response.canAskAgain };
}

let setup: Promise<void> | null = null;

export function ensureNotificationSetup(): Promise<void> {
  if (!setup) {
    setup = (async () => {
      Notifications.setNotificationHandler({
        handleNotification: async (notification) => {
          const { openItemId, openChat } = usePush.getState();
          const show = !staysSilent(notification.request.content.data, openItemId, openChat);
          return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
        },
      });
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Reminders',
          importance: AndroidImportance.HIGH,
          vibrationPattern: [0, 200, 120, 200],
        });
        await Notifications.setNotificationChannelAsync(COMMENTS_CHANNEL, { name: 'Comments', importance: AndroidImportance.HIGH });
        await Notifications.setNotificationChannelAsync(UPDATES_CHANNEL, { name: 'Work updates', importance: AndroidImportance.HIGH });
        await Notifications.setNotificationChannelAsync(CHAT_CHANNEL, { name: 'Chat', importance: AndroidImportance.HIGH });
        await Notifications.setNotificationChannelAsync(NEWS_CHANNEL, { name: 'Announcements', importance: AndroidImportance.HIGH });
      }
    })();
    setup.catch(() => {
      setup = null;
    });
  }
  return setup;
}

async function ready<T>(run: () => Promise<T>): Promise<T> {
  await ensureNotificationSetup().catch(() => undefined);
  return run();
}

let queue: Promise<unknown> = Promise.resolve();

function inTurn(run: () => Promise<void>): Promise<void> {
  const next = queue.then(() => ready(run));
  queue = next.catch(() => undefined);
  return next;
}

async function scheduledReminders(): Promise<Notifications.NotificationRequest[]> {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  return all.filter((request) => request.identifier.startsWith(ID_PREFIX));
}

async function cancelAll(): Promise<void> {
  const scheduled = await scheduledReminders();
  await Promise.all(scheduled.map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)));
}

async function syncNow(upcoming: Reminder[]): Promise<void> {
  const scheduled = await scheduledReminders();
  const wanted = new Map(upcoming.map((reminder) => [ID_PREFIX + reminder.fireKey, reminder]));
  const current = new Set<string>();
  const now = Date.now();
  for (const { identifier, content } of scheduled) {
    const reminder = wanted.get(identifier);
    if (reminder) {
      if (content.title === reminder.title && content.body === reminder.body) current.add(identifier);
      continue;
    }
    const fireAt = fireAtOf(identifier);
    if (fireAt !== null && fireAt <= now) continue;
    await Notifications.cancelScheduledNotificationAsync(identifier);
  }
  for (const [identifier, reminder] of wanted) {
    if (current.has(identifier) || reminder.fireAt < now + SCHEDULE_MARGIN_MS) continue;
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: { title: reminder.title, body: reminder.body, data: { itemId: reminder.itemId }, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminder.fireAt, channelId: CHANNEL_ID },
    }).catch(() => undefined);
  }
}

function toExact(response: { granted: boolean }): ExactAlarmStatus {
  return response.granted ? 'granted' : 'denied';
}

export const reminderPlatform: ReminderPlatform = {
  delivery: 'system',
  batteryHint: Platform.OS === 'android',

  getPermission: () => ready(async () => toInfo(await Notifications.getPermissionsAsync())),

  requestPermission: () =>
    ready(async () =>
      toInfo(await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })),
    ),

  sync: (upcoming) => inTurn(() => syncNow(upcoming)),

  clear: () =>
    inTurn(async () => {
      await cancelAll();
      await Notifications.dismissAllNotificationsAsync();
    }),

  sendTest: () =>
    ready(async () => {
      await Notifications.scheduleNotificationAsync({
        identifier: TEST_ID,
        content: { title: 'KitaDesk360 test', body: 'Reminders are working on this phone.', sound: true },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: TEST_DELAY_SECONDS,
          channelId: CHANNEL_ID,
        },
      });
    }),

  async getExactAlarms() {
    if (Platform.OS !== 'android') return 'unsupported';
    try {
      return toExact(await Notifications.getExactAlarmPermissionsAsync());
    } catch {
      return 'unsupported';
    }
  },

  async requestExactAlarms() {
    if (Platform.OS !== 'android') return 'unsupported';
    let status: ExactAlarmStatus;
    try {
      status = toExact(await Notifications.requestExactAlarmPermissionsAsync());
    } catch {
      status = toExact(await Notifications.getExactAlarmPermissionsAsync());
    }
    if (status === 'granted') await inTurn(cancelAll);
    return status;
  },

  subscribeToOpens(onOpen) {
    const open = (response: Notifications.NotificationResponse | null) => {
      const link = linkFrom(response?.notification.request.content.data);
      if (link) onOpen(link);
    };
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!response) return;
        open(response);
        Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
      })
      .catch(() => undefined);
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      open(response);
      Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
    });
    return () => subscription.remove();
  },
};
