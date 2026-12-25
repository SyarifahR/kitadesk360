import type { Deal } from '@/features/deals/logic';
import type { Item } from '@/features/items/logic';

import {
  lineText,
  monthShare,
  NO_NUMBERS,
  paceOf,
  parseCount,
  percentOf,
  progressOf,
  rankPeople,
  readTargets,
  scoreOf,
  statusOf,
  targetsToDraft,
  type Numbers,
} from '../logic';
import { parseTargets, targetId } from '../model';

const KL = 'Asia/Kuala_Lumpur';
const WEEKDAYS = [1, 2, 3, 4, 5];
const at = (iso: string) => Date.parse(`${iso}+08:00`);
const deal = (patch: Partial<Deal>) =>
  ({ id: 'd', name: 'Deal', value: 100000, stage: 'won', ownerUid: 'me', closedAt: at('2026-12-10T12:00:00'), createdAt: at('2026-12-01T09:00:00'), ...patch }) as Deal;
const item = (patch: Partial<Item>) =>
  ({ id: 'i', type: 'meeting', status: 'done', visibility: 'team', picUid: 'me', startAt: at('2026-12-10T12:00:00'), clientId: null, clientName: null, ...patch }) as Item;
const goals: Numbers = { revenue: 1000000, deals: 4, leads: 10, meetings: 8, followUps: 0 };
const half = { share: 0.5, when: 'now' } as const;

describe('progress', () => {
  it('counts only my own work, in this month, in the organisation time zone', () => {
    const progress = progressOf('me', {
      month: '2026-12',
      timeZone: KL,
      closed: [
        deal({}),
        deal({ stage: 'lost' }),
        deal({ ownerUid: 'other' }),
        deal({ closedAt: at('2026-12-01T00:00:00') }),
        deal({ closedAt: at('2026-11-30T23:59:00') }),
        deal({ closedAt: at('2027-01-01T00:00:00') }),
      ],
      created: [deal({ stage: 'lead' }), deal({ createdAt: at('2026-11-30T23:59:00') }), deal({ createdAt: null }), deal({ ownerUid: 'other' })],
      done: [
        item({}),
        item({ type: 'appointment' }),
        item({ picUid: 'other' }),
        item({ visibility: 'private' }),
        item({ status: 'todo' }),
        item({ type: 'task' }),
        item({ type: 'task', clientName: 'Dr Melati' }),
        item({ type: 'task', clientId: 'c1', startAt: at('2027-01-01T00:00:00') }),
      ],
    });
    expect(progress).toEqual({ revenue: 200000, deals: 2, leads: 1, meetings: 2, followUps: 1, won: 2, lost: 1, conversion: 67 });
  });
});

describe('pace', () => {
  it('counts finished working days, so nobody is behind on day one', () => {
    expect(monthShare('2026-12', '2026-12-01', WEEKDAYS)).toBe(0);
    expect(monthShare('2026-12', '2026-12-24', WEEKDAYS)).toBeCloseTo(17 / 23);
    expect(monthShare('2026-12', '2026-12-16', [])).toBeCloseTo(15 / 31);
    expect(monthShare('2026-11', '2026-12-24', WEEKDAYS)).toBe(1);
    expect(monthShare('2027-01', '2026-12-24', WEEKDAYS)).toBe(0);
  });

  it('gives the right status', () => {
    expect(statusOf('deals', 0, 0, half)).toBe('none');
    expect(statusOf('deals', 4, 4, half)).toBe('achieved');
    expect(statusOf('deals', 2, 5, half)).toBe('onTrack');
    expect(statusOf('deals', 1, 5, half)).toBe('behind');
    expect(statusOf('revenue', 499999, 1000000, half)).toBe('behind');
    expect(statusOf('deals', 1, 5, paceOf('2026-11', '2026-12-24', WEEKDAYS))).toBe('missed');
    expect(statusOf('deals', 0, 5, paceOf('2027-01', '2026-12-24', WEEKDAYS))).toBe('ahead');
  });
});

describe('score', () => {
  it('averages the measures that have a target, without extra credit above 100%', () => {
    const score = scoreOf({ revenue: 5000000, deals: 2, leads: 5, meetings: 4, followUps: 9 }, goals, half);
    expect(score.part).toBeCloseTo((1 + 0.5 + 0.5 + 0.5) / 4);
    expect(score.status).toBe('onTrack');
    expect(score.lines.find((l) => l.measure === 'followUps')?.status).toBe('none');
  });

  it('is behind when one measure is, and achieved only when all are', () => {
    expect(scoreOf({ ...goals, leads: 0 }, goals, half).status).toBe('behind');
    expect(scoreOf(goals, goals, half).status).toBe('achieved');
    expect(scoreOf(goals, null, half)).toMatchObject({ part: null, status: 'none' });
    expect(scoreOf(goals, NO_NUMBERS, half).status).toBe('none');
  });

  it('never shows 100% before the target is reached', () => {
    expect(percentOf(0.999)).toBe(99);
    expect(percentOf(1)).toBe(100);
  });
});

describe('leaderboard', () => {
  it('ranks by targets reached, then revenue, shares ties and leaves people without targets last', () => {
    const person = (name: string, part: number | null, revenue: number) => ({ name, revenue, overall: { lines: [], part, status: 'onTrack' as const } });
    const ranked = rankPeople([person('No', null, 900), person('C', 0.5, 100), person('B', 0.5, 300), person('A', 0.5, 300), person('Top', 0.9, 0)]);
    expect(ranked.map((p) => [p.name, p.place])).toEqual([['Top', 1], ['A', 2], ['B', 2], ['C', 4], ['No', null]]);
  });
});

describe('target form', () => {
  it('reads amounts and counts, and empty boxes as no target', () => {
    const draft = { revenue: '20,000.50', deals: '2', leads: '', meetings: ' 6 ', followUps: '' };
    expect(readTargets(draft)).toEqual({ numbers: { revenue: 2000050, deals: 2, leads: 0, meetings: 6, followUps: 0 }, errors: {}, empty: false });
    expect(readTargets(targetsToDraft(null)).empty).toBe(true);
    expect(readTargets(targetsToDraft(goals)).numbers).toEqual(goals);
  });

  it('points at what is wrong', () => {
    const { numbers, errors } = readTargets({ revenue: 'abc', deals: '1.5', leads: '10001', meetings: '-1', followUps: '3' });
    expect(numbers).toBeNull();
    expect(Object.keys(errors)).toEqual(['revenue', 'deals', 'leads', 'meetings']);
    expect(parseCount('10000')).toBe(10000);
  });

  it('writes a line in plain words', () => {
    expect(lineText({ measure: 'revenue', value: 820000, target: 2000000 }, 'MYR')).toBe('RM 8,200 of RM 20,000');
    expect(lineText({ measure: 'leads', value: 3, target: 0 }, 'MYR')).toBe('3');
  });
});

describe('saved targets', () => {
  it('are read safely', () => {
    expect(targetId('u1', '2026-12')).toBe('u1_2026-12');
    expect(parseTargets({ uid: 'u1', month: '2026-12', targets: { revenue: 5, deals: 'x', leads: -1 }, proposal: null })).toEqual({
      uid: 'u1',
      month: '2026-12',
      targets: { ...NO_NUMBERS, revenue: 5 },
      proposal: null,
    });
    expect(parseTargets({ month: '2026-12' })).toBeNull();
    expect(parseTargets(undefined)).toBeNull();
  });
});
