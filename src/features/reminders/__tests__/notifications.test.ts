import * as Notifications from 'expo-notifications';

import type { Reminder } from '../logic';
import { reminderPlatform } from '../notifications';

const mocked = jest.mocked(Notifications);
const HOUR = 3_600_000;

function reminder(id: string, fireAt: number, patch: Partial<Reminder> = {}): Reminder {
  return { fireKey: `${id}:10@${fireAt}`, itemId: id, type: 'task', title: `Title ${id}`, body: 'Due Today', eventAt: fireAt, fireAt, expiresAt: fireAt + HOUR, ...patch };
}

function onPhone(list: { identifier: string; title?: string; body?: string }[]) {
  mocked.getAllScheduledNotificationsAsync.mockResolvedValueOnce(
    list.map(({ identifier, title, body }) => ({ identifier, content: { title, body } })) as unknown as Notifications.NotificationRequest[],
  );
}

beforeEach(() => jest.clearAllMocks());

describe('phone reminders', () => {
  it('adds new ones, keeps matching ones and cancels those no longer wanted', async () => {
    const at = Date.now() + HOUR;
    const keep = reminder('keep', at);
    const add = reminder('add', at + 1000);
    onPhone([
      { identifier: `kitadesk:${keep.fireKey}`, title: keep.title, body: keep.body },
      { identifier: `kitadesk:old:10@${at}` },
      { identifier: 'another-app' },
    ]);
    await reminderPlatform.sync([keep, add]);
    expect(mocked.cancelScheduledNotificationAsync.mock.calls).toEqual([[`kitadesk:old:10@${at}`]]);
    expect(mocked.scheduleNotificationAsync.mock.calls).toEqual([
      [
        {
          identifier: `kitadesk:${add.fireKey}`,
          content: { title: 'Title add', body: 'Due Today', data: { itemId: 'add' }, sound: true },
          trigger: { type: 'date', date: add.fireAt, channelId: 'reminders' },
        },
      ],
    ]);
  });

  it('replaces a waiting reminder when the item was renamed', async () => {
    const r = reminder('a', Date.now() + HOUR, { title: 'New name' });
    onPhone([{ identifier: `kitadesk:${r.fireKey}`, title: 'Old name', body: r.body }]);
    await reminderPlatform.sync([r]);
    expect(mocked.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });

  it('leaves one alone when its time has just passed, so a late one still arrives', async () => {
    onPhone([{ identifier: `kitadesk:a:10@${Date.now() - 30_000}` }]);
    await reminderPlatform.sync([]);
    expect(mocked.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });

  it('clears everything of ours on sign out, after any sync still running', async () => {
    const order: string[] = [];
    const at = Date.now() + HOUR;
    onPhone([]);
    onPhone([{ identifier: `kitadesk:a:10@${at}` }, { identifier: 'another-app' }]);
    mocked.scheduleNotificationAsync.mockImplementationOnce(async () => {
      order.push('scheduled');
      return 'id';
    });
    mocked.cancelScheduledNotificationAsync.mockImplementationOnce(async (id) => {
      order.push(`cancelled ${id}`);
    });
    await Promise.all([reminderPlatform.sync([reminder('a', at)]), reminderPlatform.clear()]);
    expect(order).toEqual(['scheduled', `cancelled kitadesk:a:10@${at}`]);
    expect(mocked.dismissAllNotificationsAsync).toHaveBeenCalledTimes(1);
  });

  it('opens the item from a tapped reminder, also when the tap started the app', async () => {
    const tap = (itemId: string) => ({ notification: { request: { content: { data: { itemId } } } } }) as unknown as Notifications.NotificationResponse;
    mocked.getLastNotificationResponseAsync.mockResolvedValueOnce(tap('first'));
    const opened: unknown[] = [];
    reminderPlatform.subscribeToOpens((link) => void opened.push(link));
    await new Promise((resolve) => setImmediate(resolve));
    mocked.addNotificationResponseReceivedListener.mock.calls[0][0](tap('second'));
    const page = (params: object) => ({ pathname: '/item/[id]', params });
    expect(opened).toEqual([page({ id: 'first' }), page({ id: 'second' })]);
    const links: unknown[] = [];
    reminderPlatform.subscribeToOpens((link) => void links.push(link));
    const open = mocked.addNotificationResponseReceivedListener.mock.calls[1][0];
    open(tap('third'));
    open({ notification: { request: { content: { data: { itemId: 'third', topic: 'comment', commentId: 'c9' } } } } } as never);
    expect(links).toEqual([page({ id: 'third' }), page({ id: 'third', comment: 'c9' })]);
    expect(mocked.clearLastNotificationResponseAsync).toHaveBeenCalledTimes(4);
  });
});
