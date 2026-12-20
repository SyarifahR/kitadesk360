import {
  boardColumns,
  isRanked,
  normaliseSortOrder,
  RANK_BASE,
  rankKey,
  sortByRank,
  sortOrderForMove,
  UNRANKED,
} from '../ranking';
import { columnAfterDrag, indexAfterDrag } from '@/lib/dragMath';

import type { Item } from '../logic';

const DAY = 24 * 3600000;
const T0 = new Date('2026-12-21T02:00:00Z').getTime();

type R = Pick<Item, 'id' | 'sortOrder' | 'priority' | 'startAt' | 'status'>;
const r = (id: string, patch: Partial<R> = {}): R => ({
  id,
  sortOrder: UNRANKED,
  priority: 'medium',
  startAt: T0,
  status: 'todo',
  ...patch,
});

describe('ranking', () => {
  it('treats old creation-time sort orders as unranked', () => {
    expect(normaliseSortOrder(Date.now())).toBe(UNRANKED);
    expect(normaliseSortOrder('x')).toBe(UNRANKED);
    expect(normaliseSortOrder(RANK_BASE * 2.5)).toBe(RANK_BASE * 2.5);
    expect(isRanked({ sortOrder: RANK_BASE * 2.5 })).toBe(true);
  });

  it('orders unranked items by priority, then date', () => {
    const list = [
      r('lowSoon', { priority: 'low', startAt: T0 }),
      r('urgentLate', { priority: 'urgent', startAt: T0 + 5 * DAY }),
      r('highSoon', { priority: 'high', startAt: T0 }),
      r('highLater', { priority: 'high', startAt: T0 + DAY }),
    ];
    expect(sortByRank(list).map((i) => i.id)).toEqual(['urgentLate', 'highSoon', 'highLater', 'lowSoon']);
  });

  it('places a moved item exactly where it was dropped', () => {
    const list = sortByRank([
      r('a', { priority: 'urgent' }),
      r('b', { priority: 'high' }),
      r('c', { priority: 'medium' }),
      r('d', { priority: 'low' }),
    ]);
    const check = (from: number, to: number, expected: string[]) => {
      const value = sortOrderForMove(list, from, to);
      expect(value).not.toBeNull();
      const moved = list.map((i, index) => (index === from ? { ...i, sortOrder: value as number } : i));
      expect(sortByRank(moved).map((i) => i.id)).toEqual(expected);
      expect(isRanked({ sortOrder: value as number })).toBe(true);
    };
    check(3, 0, ['d', 'a', 'b', 'c']);
    check(0, 3, ['b', 'c', 'd', 'a']);
    check(3, 1, ['a', 'd', 'b', 'c']);
    check(1, 2, ['a', 'c', 'b', 'd']);
  });

  it('ignores moves that change nothing', () => {
    const list = [r('a'), r('b')];
    expect(sortOrderForMove(list, 1, 1)).toBeNull();
    expect(sortOrderForMove([r('a')], 0, 3)).toBeNull();
  });

  it('keeps a ranked item in place when others change priority', () => {
    const list = sortByRank([r('a', { priority: 'urgent' }), r('b', { priority: 'low' })]);
    const value = sortOrderForMove(list, 1, 0) as number;
    const after = sortByRank([{ ...list[0], priority: 'urgent' as const }, { ...list[1], sortOrder: value }]);
    expect(after.map((i) => i.id)).toEqual(['b', 'a']);
    expect(rankKey(after[0])).toBe(value);
  });

  it('splits items into board columns', () => {
    const cols = boardColumns([
      r('a', { status: 'in_progress' }),
      r('b', { status: 'done', startAt: T0 - DAY }),
      r('c', { status: 'done', startAt: T0 }),
      r('d', { status: 'cancelled' }),
      r('e'),
    ]);
    expect(cols.todo.map((i) => i.id)).toEqual(['e']);
    expect(cols.in_progress.map((i) => i.id)).toEqual(['a']);
    expect(cols.done.map((i) => i.id)).toEqual(['c', 'b']);
  });

  it('works out drop positions from the drag distance', () => {
    expect(columnAfterDrag(0, 140, 280, 3)).toBe(1);
    expect(columnAfterDrag(0, 120, 280, 3)).toBe(0);
    expect(columnAfterDrag(2, 900, 280, 3)).toBe(2);
    expect(columnAfterDrag(1, -300, 280, 3)).toBe(0);
    const heights = [60, 80, 60, 60];
    expect(indexAfterDrag(0, 30, heights, 8)).toBe(0);
    expect(indexAfterDrag(0, 50, heights, 8)).toBe(1);
    expect(indexAfterDrag(0, 400, heights, 8)).toBe(3);
    expect(indexAfterDrag(3, -100, heights, 8)).toBe(2);
    expect(indexAfterDrag(3, -110, heights, 8)).toBe(2);
    expect(indexAfterDrag(3, -115, heights, 8)).toBe(1);
  });
});
