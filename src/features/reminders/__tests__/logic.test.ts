import type { Item } from '@/features/items/logic';
import { migrateReminders } from '@/store/reminders';

import { collectReminders, dueReminders, fireAtOf, pruneExpired, relativeLabel, upcomingReminders } from '../logic';

const KL = 'Asia/Kuala_Lumpur';
const kl = (date: string, time: string) => new Date(`${date}T${time}:00+08:00`).getTime();
const MIN = 60_000;
const START = kl('2026-12-23', '10:00');

function item(id: string, patch: Partial<Item> = {}): Item {
  return {
    id,
    type: 'meeting',
    title: `Title ${id}`,
    notes: '',
    priority: 'medium',
    status: 'todo',
    startAt: START,
    endAt: START + 60 * MIN,
    assigneeUids: ['u1', 'u2'],
    visibility: 'team',
    viewerUids: ['u1', 'u2'],
    declinedUids: [],
    acceptedUids: ['u1', 'u2'],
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

describe('reminder rules', () => {
  it('works out each chosen time, soonest first, with wording for the moment it fires', () => {
    const list = collectReminders(
      [item('a', { clientName: 'Farid', location: 'KLCC' }), item('b', { type: 'task', endAt: null })],
      new Map([['a', [10, 1440]], ['b', [0]]]),
      'u1',
      KL,
    );
    expect(list.map((r) => [r.fireKey, r.body])).toEqual([
      [`a:1440@${START - 1440 * MIN}`, 'Tomorrow, 10:00 AM – 11:00 AM · Farid, KLCC'],
      [`a:10@${START - 10 * MIN}`, 'Today, 10:00 AM – 11:00 AM · Farid, KLCC'],
      [`b:0@${START}`, 'Due Today, 10:00 AM'],
    ]);
  });

  it('leaves out items that are done, ticked done by me, or no longer mine', () => {
    const items = [
      item('done', { status: 'done' }),
      item('ticked', { doneUids: ['u2'] }),
      item('removed', { assigneeUids: ['u1'] }),
      item('none'),
      item('mine'),
    ];
    const offsets = new Map(['done', 'ticked', 'removed', 'mine'].map((id) => [id, [10 as const]]));
    expect(collectReminders(items, offsets, 'u2', KL).map((r) => r.itemId)).toEqual(['mine']);
  });

  it('schedules only what is still ahead, up to the phone limit', () => {
    const list = collectReminders([item('a')], new Map([['a', [0, 10, 60]]]), 'u1', KL);
    expect(upcomingReminders(list, START - 30 * MIN).map((r) => r.fireAt)).toEqual([START - 10 * MIN, START]);
    expect(upcomingReminders(list, START - 90 * MIN, 1)).toHaveLength(1);
  });

  it('shows one due reminder per item until it ends or is dismissed', () => {
    const list = collectReminders([item('a')], new Map([['a', [0, 10]]]), 'u1', KL);
    expect(dueReminders(list, START - 11 * MIN, {})).toEqual([]);
    expect(dueReminders(list, START - 5 * MIN, {}).map((r) => r.fireKey)).toEqual([`a:10@${START - 10 * MIN}`]);
    expect(dueReminders(list, START + MIN, {}).map((r) => r.fireKey)).toEqual([`a:0@${START}`]);
    expect(dueReminders(list, START + MIN, { [`a:0@${START}`]: START + 60 * MIN })).toEqual([]);
    expect(dueReminders(list, START + 60 * MIN, {})).toEqual([]);
  });

  it('says how far away the item is', () => {
    const at = (minutes: number, type: Item['type'] = 'meeting') => relativeLabel({ type, eventAt: START }, START - minutes * MIN, KL);
    expect(at(10)).toBe('Starts in 10 min');
    expect(at(0)).toBe('Starts now');
    expect(at(-5)).toBe('Started 5 min ago');
    expect(at(10, 'task')).toBe('Due in 10 min');
    expect(at(-5, 'task')).toBe('Was due 5 min ago');
    expect(at(120)).toBe('Starts today, 10:00 AM');
    expect(at(1440, 'task')).toBe('Due tomorrow, 10:00 AM');
  });

  it('reads the time from an id, and tidies saved dismissals', () => {
    expect(fireAtOf(`kitadesk:a:10@${START}`)).toBe(START);
    expect(fireAtOf('kitadesk:broken')).toBeNull();
    expect(pruneExpired({ a: 5, b: 20 }, 10)).toEqual({ b: 20 });
    expect(migrateReminders({ asked: 'yes', dismissed: { a: 5, b: 'x' } })).toEqual({ asked: false, dismissed: { a: 5 } });
    expect(migrateReminders(null)).toEqual({ asked: false, dismissed: {} });
  });
});
