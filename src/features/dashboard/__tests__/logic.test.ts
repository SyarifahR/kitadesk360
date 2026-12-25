import type { Item } from '@/features/items/logic';
import type { Member } from '@/features/organisation/model';

import { buildMyDay, buildTeamDay } from '../logic';

const KL = 'Asia/Kuala_Lumpur';
const kl = (date: string, time: string) => new Date(`${date}T${time}:00+08:00`).getTime();
const NOW = kl('2026-12-23', '12:00');

function item(id: string, startAt: number, patch: Partial<Item> = {}): Item {
  return {
    id,
    type: 'meeting',
    title: id,
    notes: '',
    priority: 'medium',
    status: 'todo',
    startAt,
    endAt: startAt + 3_600_000,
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

function member(uid: string, fullName: string): Member {
  return { uid, fullName, username: uid, jobTitle: 'Sales Executive', jobTitleOther: null, permission: 'member', photo: null };
}

const both = { assigneeUids: ['u1', 'u2'], acceptedUids: ['u1', 'u2'] };
const items = [
  item('late today', kl('2026-12-23', '16:00')),
  item('early today', kl('2026-12-23', '09:00')),
  item('yesterday', kl('2026-12-22', '10:00'), both),
  item('friday', kl('2026-12-25', '10:00'), { priority: 'urgent', assigneeUids: ['u2'], acceptedUids: ['u2'], picUid: 'u2' }),
  item('next week', kl('2026-12-28', '10:00'), { type: 'task', endAt: null, rankBy: { u1: 1e13 } }),
  item('asked', kl('2026-12-24', '10:00'), { assigneeUids: ['u1'], acceptedUids: [], createdBy: 'u2' }),
  item('my part done', kl('2026-12-23', '10:00'), { ...both, picUid: 'u2', doneUids: ['u1'] }),
  item('finished', kl('2026-12-23', '10:00'), { status: 'done' }),
];

describe('My Day', () => {
  const day = buildMyDay(items, 'u1', NOW, KL);

  it('lists today in time order, without parts I finished', () => {
    expect(day.today.map((i) => i.id)).toEqual(['early today', 'late today']);
  });

  it('counts overdue and lists older ones apart from today', () => {
    expect(day.overdue).toBe(2);
    expect(day.earlier.map((i) => i.id)).toEqual(['yesterday']);
  });

  it('keeps requests out of my list until I accept, and follows my own order', () => {
    expect(day.waiting).toBe(1);
    expect(day.open).toBe(4);
    expect(day.priorities.map((i) => i.id)).toEqual(['next week', 'yesterday', 'early today', 'late today']);
  });
});

describe('Team dashboard', () => {
  const day = buildTeamDay(items, [member('u3', 'Cik Siti'), member('u1', 'Aina'), member('u2', 'Ben')], NOW, KL);

  it('sums up today, this week and overdue', () => {
    expect([day.open, day.today, day.week, day.overdue]).toEqual([7, 3, 5, 3]);
    expect(day.days.map((d) => d.count)).toEqual([0, 1, 3, 1, 1, 0, 0]);
    expect(day.days[0].key).toBe('2026-12-21');
  });

  it('lists upcoming appointments and meetings, not tasks', () => {
    expect(day.upcoming.map((i) => i.id)).toEqual(['late today', 'asked', 'friday']);
  });

  it('shows open, overdue and waiting work per member, most pressing first', () => {
    expect(day.workload.map((w) => [w.member.uid, w.open, w.overdue, w.waiting])).toEqual([
      ['u1', 4, 2, 1],
      ['u2', 3, 2, 0],
      ['u3', 0, 0, 0],
    ]);
    expect(day.workload.map((w) => w.share)).toEqual([1, 0.75, 0]);
  });

  it('copes with an empty team', () => {
    expect(buildTeamDay([], [], NOW, KL)).toMatchObject({ open: 0, workload: [], upcoming: [] });
  });
});
