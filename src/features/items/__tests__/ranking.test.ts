import {
  boardColumns,
  isRanked,
  normaliseSortOrder,
  RANK_BASE,
  rankKey,
  sortByRank,
  ranksForMove,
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
      const ranks = ranksForMove(list, from, to);
      expect(ranks).toHaveLength(1);
      const { value } = ranks[0];
      const moved = list.map((i, index) => (index === from ? { ...i, sortOrder: value } : i));
      expect(sortByRank(moved).map((i) => i.id)).toEqual(expected);
      expect(isRanked({ sortOrder: value })).toBe(true);
    };
    check(3, 0, ['d', 'a', 'b', 'c']);
    check(0, 3, ['b', 'c', 'd', 'a']);
    check(3, 1, ['a', 'd', 'b', 'c']);
    check(1, 2, ['a', 'c', 'b', 'd']);
  });

  it('ignores moves that change nothing', () => {
    const list = [r('a'), r('b')];
    expect(ranksForMove(list, 1, 1)).toEqual([]);
    expect(ranksForMove([r('a')], 0, 3)).toEqual([]);
  });

  it('can order items that have the same priority and time, in every direction', () => {
    const twins = sortByRank(['a', 'b', 'c', 'd', 'e'].map((id) => r(id)));
    for (let from = 0; from < twins.length; from += 1) {
      for (let to = 0; to < twins.length; to += 1) {
        const expected = twins.map((i) => i.id).filter((_, i) => i !== from);
        expected.splice(to, 0, twins[from].id);
        const ranks = new Map(ranksForMove(twins, from, to).map((m) => [m.item.id, m.value]));
        const after = sortByRank(twins.map((i) => ({ ...i, sortOrder: ranks.get(i.id) ?? i.sortOrder })));
        expect(after.map((i) => i.id)).toEqual(expected);
      }
    }
  });

  it('still works after hundreds of moves into the same gap', () => {
    let list = sortByRank(['a', 'b', 'c', 'd'].map((id, i) => r(id, { startAt: T0 + i })));
    for (let turn = 0; turn < 300; turn += 1) {
      const wanted = [list[0].id, list[3].id, list[1].id, list[2].id];
      const ranks = new Map(ranksForMove(list, 3, 1).map((m) => [m.item.id, m.value]));
      list = sortByRank(list.map((i) => ({ ...i, sortOrder: ranks.get(i.id) ?? i.sortOrder })));
      expect(list.map((i) => i.id)).toEqual(wanted);
    }
  });

  it('never ranks an item for someone who may not', () => {
    const twins = sortByRank(['a', 'b', 'c'].map((id) => r(id)));
    expect(ranksForMove(twins, 2, 1, (i) => i.id !== 'b').map((m) => m.item.id)).toEqual(['c']);
  });

  it('keeps a ranked item in place when others change priority', () => {
    const list = sortByRank([r('a', { priority: 'urgent' }), r('b', { priority: 'low' })]);
    const [{ value }] = ranksForMove(list, 1, 0);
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
