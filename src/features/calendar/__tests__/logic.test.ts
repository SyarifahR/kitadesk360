import type { Item } from '@/features/items/logic';

import { dropSpot, ranksForColumn, scheduleAt } from '../drag';
import {
  addDaysToKey,
  addMonthsToKey,
  hourLabel,
  itemsByDay,
  layoutDay,
  matchesPerson,
  monthGridKeys,
  rangeTitle,
  shiftAnchor,
  slotTime,
  weekKeys,
  weekStartKey,
} from '../logic';

const KL = 'Asia/Kuala_Lumpur';
const kl = (date: string, time: string) => new Date(`${date}T${time}:00+08:00`).getTime();

function item(id: string, patch: Partial<Item> = {}): Item {
  return {
    id,
    type: 'meeting',
    title: id,
    notes: '',
    priority: 'medium',
    status: 'todo',
    startAt: kl('2026-12-21', '09:00'),
    endAt: kl('2026-12-21', '10:00'),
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

describe('calendar dates', () => {
  it('starts weeks on Monday', () => {
    expect(weekStartKey('2026-12-20')).toBe('2026-12-14');
    expect(weekStartKey('2026-12-21')).toBe('2026-12-21');
    expect(weekKeys('2026-12-23')).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
  });

  it('builds a six-week month grid from the Monday before the 1st', () => {
    const grid = monthGridKeys('2026-12-20');
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe('2026-11-30');
    expect(grid[41]).toBe('2027-01-10');
  });

  it('moves by day, week and month, keeping the day within short months', () => {
    expect(addDaysToKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftAnchor('day', '2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftAnchor('week', '2026-12-28', 1)).toBe('2027-01-04');
    expect(addMonthsToKey('2027-01-31', 1)).toBe('2027-02-28');
    expect(shiftAnchor('month', '2026-12-15', -1)).toBe('2026-11-15');
  });

  it('titles each view', () => {
    expect(rangeTitle('month', '2026-12-20')).toBe('December 2026');
    expect(rangeTitle('day', '2026-12-20')).toBe('Sun 20 Dec 2026');
    expect(rangeTitle('week', '2026-12-23')).toBe('21 – 27 Dec 2026');
    expect(rangeTitle('week', '2026-12-01')).toBe('30 Nov – 6 Dec 2026');
    expect(rangeTitle('week', '2026-12-30')).toBe('28 Dec 2026 – 3 Jan 2027');
  });

  it('labels hours and rounds taps down to half-hour slots', () => {
    expect(hourLabel(0)).toBe('12 AM');
    expect(hourLabel(9)).toBe('9 AM');
    expect(hourLabel(12)).toBe('12 PM');
    expect(hourLabel(17)).toBe('5 PM');
    expect(slotTime(9 * 60 + 44)).toBe('09:30');
    expect(slotTime(-5)).toBe('00:00');
    expect(slotTime(24 * 60 + 10)).toBe('23:30');
  });
});

describe('calendar items', () => {
  it('filters by person', () => {
    const shared = item('a', { assigneeUids: ['u2', 'u3'], createdBy: 'u1' });
    expect(matchesPerson(shared, 'all', 'u9')).toBe(true);
    expect(matchesPerson(shared, 'mine', 'u1')).toBe(true);
    expect(matchesPerson(shared, 'mine', 'u3')).toBe(true);
    expect(matchesPerson(shared, 'mine', 'u4')).toBe(false);
    expect(matchesPerson(shared, 'member:u2', 'u1')).toBe(true);
    expect(matchesPerson(shared, 'member:u1', 'u1')).toBe(false);
  });

  it('groups items by their local day in time order', () => {
    const late = item('late', { startAt: kl('2026-12-21', '23:30'), endAt: null });
    const early = item('early', { startAt: kl('2026-12-21', '08:00') });
    const next = item('next', { startAt: kl('2026-12-22', '00:30') });
    const days = itemsByDay([late, next, early], KL);
    expect(days.get('2026-12-21')?.map((i) => i.id)).toEqual(['early', 'late']);
    expect(days.get('2026-12-22')?.map((i) => i.id)).toEqual(['next']);
  });

  it('places blocks in minutes and gives tasks a short block', () => {
    const meeting = item('m');
    const task = item('t', { type: 'task', startAt: kl('2026-12-21', '17:00'), endAt: null });
    const blocks = layoutDay([task, meeting], '2026-12-21', KL);
    expect(blocks.map((b) => [b.item.id, b.start, b.end])).toEqual([
      ['m', 540, 600],
      ['t', 1020, 1050],
    ]);
  });

  it('puts overlapping items side by side', () => {
    const a = item('a', { startAt: kl('2026-12-21', '09:00'), endAt: kl('2026-12-21', '11:00') });
    const b = item('b', { startAt: kl('2026-12-21', '10:00'), endAt: kl('2026-12-21', '10:30') });
    const c = item('c', { startAt: kl('2026-12-21', '10:30'), endAt: kl('2026-12-21', '12:00') });
    const d = item('d', { startAt: kl('2026-12-21', '13:00'), endAt: kl('2026-12-21', '14:00') });
    const blocks = Object.fromEntries(layoutDay([a, b, c, d], '2026-12-21', KL).map((x) => [x.item.id, x]));
    expect([blocks.a.column, blocks.b.column, blocks.c.column]).toEqual([0, 1, 1]);
    expect([blocks.a.columns, blocks.b.columns, blocks.c.columns]).toEqual([2, 2, 2]);
    expect([blocks.d.column, blocks.d.columns]).toEqual([0, 1]);
  });

  it('leaves an item in place when nobody else’s equal item can make room for it', () => {
    const at = { startAt: kl('2026-12-21', '09:00'), endAt: kl('2026-12-21', '10:00') };
    const mine = item('a', { ...at, assigneeUids: ['u1'], acceptedUids: ['u1'], picUid: 'u1' });
    const others = ['b', 'c'].map((id) => item(id, { ...at, assigneeUids: ['u2'], acceptedUids: ['u2'], picUid: 'u2' }));
    const blocks = layoutDay([mine, ...others], '2026-12-21', KL, 'u1');
    expect(ranksForColumn(blocks, 'a', 1, 'u1')).toEqual([]);
    expect(ranksForColumn(blocks, 'a', 2, 'u1').map((r) => r.item.id)).toEqual(['a']);
  });

  it('draws items at their clock time on a day when the clocks change', () => {
    const noon = Date.UTC(2027, 2, 28, 11, 0);
    const [block] = layoutDay([item('noon', { startAt: noon, endAt: noon + 3600000 })], '2027-03-28', 'Europe/London');
    expect([block.at, block.start, block.end]).toEqual([720, 720, 780]);
  });

  it('keeps late items inside the day', () => {
    const late = item('late', { startAt: kl('2026-12-21', '23:50'), endAt: kl('2026-12-22', '01:00') });
    const [block] = layoutDay([late], '2026-12-21', KL);
    expect(block.end).toBe(1440);
    expect(block.end - block.start).toBeGreaterThanOrEqual(30);
  });
});

describe('dragging in the hour grid', () => {
  const at = (time: string) => kl('2026-12-21', time);
  const base = { block: { at: 607, length: 45, column: 0, columns: 2 }, dayIndex: 1, dayCount: 7, dayWidth: 100, hourHeight: 60, canMove: true, canRank: true };

  it('moves up and down in 5-minute steps and stays inside the day', () => {
    expect(dropSpot({ ...base, dx: 0, dy: 34 })).toEqual({ dayIndex: 1, start: 640, column: 0 });
    expect(dropSpot({ ...base, dx: 0, dy: -5000 }).start).toBe(0);
    expect(dropSpot({ ...base, dx: 0, dy: 5000 }).start).toBe(1390);
    expect(dropSpot({ ...base, dx: 0, dy: 0 }).start).toBe(607);
  });

  it('moves sideways to the next place, or to another day', () => {
    expect(dropSpot({ ...base, dx: 50, dy: 0 })).toEqual({ dayIndex: 1, start: 607, column: 1 });
    expect(dropSpot({ ...base, dx: 110, dy: 0 })).toEqual({ dayIndex: 2, start: 607, column: 0 });
    expect(dropSpot({ ...base, dx: 9999, dy: 0 }).dayIndex).toBe(6);
  });

  it('does nothing the person is not allowed to do', () => {
    expect(dropSpot({ ...base, dx: 110, dy: 200, canMove: false, canRank: false })).toEqual({ dayIndex: 1, start: 607, column: 0 });
    expect(dropSpot({ ...base, dx: 110, dy: 200, canMove: false })).toEqual({ dayIndex: 1, start: 607, column: 1 });
  });

  it('keeps the length when it moves', () => {
    expect(scheduleAt({ type: 'meeting' }, 45, '2026-12-22', 640)).toEqual({ date: '2026-12-22', startTime: '10:40', endTime: '11:25' });
  });

  it('swaps items in the same hour using my own My tasks order', () => {
    const a = item('a', { startAt: at('10:00'), endAt: at('10:40') });
    const b = item('b', { startAt: at('10:10'), endAt: at('10:50') });
    const before = layoutDay([a, b], '2026-12-21', KL, 'u1');
    expect(before.map((x) => [x.item.id, x.column, x.columns])).toEqual([['a', 0, 2], ['b', 1, 2]]);
    const ranks = ranksForColumn(before, 'b', 0, 'u1');
    expect(ranks.map((r) => r.item.id)).toEqual(['b']);
    const rank = ranks[0].value;
    const after = layoutDay([a, { ...b, rankBy: { u1: rank } }], '2026-12-21', KL, 'u1');
    expect(after.map((x) => [x.item.id, x.column])).toEqual([['a', 1], ['b', 0]]);
    expect(layoutDay([a, { ...b, rankBy: { u1: rank } }], '2026-12-21', KL, 'u2').map((x) => x.column)).toEqual([0, 1]);
    expect(ranksForColumn(before, 'b', 1, 'u1')).toEqual([]);
  });

  it('fits several short items in one hour', () => {
    const list = ['10:00', '10:10', '10:20', '10:45'].map((time, i) => item(`i${i}`, { startAt: at(time), endAt: at(time) + 10 * 60_000 }));
    const blocks = layoutDay(list, '2026-12-21', KL, 'u1');
    expect(blocks.map((x) => x.at)).toEqual([600, 610, 620, 645]);
    for (const x of blocks) {
      for (const y of blocks) {
        if (x !== y && x.start < y.end && y.start < x.end) expect(x.column).not.toBe(y.column);
      }
    }
  });
});
