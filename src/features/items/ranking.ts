import type { Item, ItemStatus, Priority } from './logic';

export const RANK_BASE = 1e13;
export const UNRANKED = 0;
const EDGE_STEP = 60_000;
const SMALLEST_STEP = 1;

const priorityOrder: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

type Rankable = Pick<Item, 'id' | 'sortOrder' | 'priority' | 'startAt'>;

export function isRanked(item: Pick<Item, 'sortOrder'>): boolean {
  return item.sortOrder >= RANK_BASE;
}

export function normaliseSortOrder(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= RANK_BASE ? value : UNRANKED;
}

export function rankKey(item: Rankable): number {
  if (isRanked(item)) return item.sortOrder;
  return (priorityOrder[item.priority] + 1) * RANK_BASE + item.startAt;
}

export function compareByRank(a: Rankable, b: Rankable): number {
  return rankKey(a) - rankKey(b) || a.startAt - b.startAt || a.id.localeCompare(b.id);
}

export function sortByRank<T extends Rankable>(items: T[]): T[] {
  return [...items].sort(compareByRank);
}

function sortOrderForMove<T extends Rankable>(list: T[], from: number, to: number): number | null {
  if (from === to || from < 0 || from >= list.length) return null;
  const target = Math.max(0, Math.min(list.length - 1, to));
  if (target === from) return null;
  const rest = list.filter((_, i) => i !== from);
  const above = rest[target - 1];
  const below = rest[target];
  let value: number;
  if (above && below) value = (rankKey(above) + rankKey(below)) / 2;
  else if (below) value = rankKey(below) - EDGE_STEP;
  else if (above) value = rankKey(above) + EDGE_STEP;
  else return null;
  return Math.max(RANK_BASE, value);
}

export type RankMove<T> = { item: T; value: number };

export function ranksForMove<T extends Rankable>(list: T[], from: number, to: number, canRank: (item: T) => boolean = () => true): RankMove<T>[] {
  const value = sortOrderForMove(list, from, to);
  if (value === null) return [];
  const rest = list.filter((_, i) => i !== from);
  let next = Math.max(0, Math.min(rest.length, to));
  const start = next > 0 ? rankKey(rest[next - 1]) : RANK_BASE;
  if ((next === 0 || start < value) && (next === rest.length || value < rankKey(rest[next]))) return [{ item: list[from], value }];
  const pushed = [list[from]];
  while (next < rest.length && rankKey(rest[next]) - start < (pushed.length + 1) * SMALLEST_STEP) {
    pushed.push(rest[next]);
    next += 1;
  }
  const room = next < rest.length ? rankKey(rest[next]) - start : Infinity;
  const step = Math.min(EDGE_STEP, room / (pushed.length + 1));
  return pushed.map((item, i) => ({ item, value: start + step * (i + 1) })).filter(({ item }) => canRank(item));
}

export const BOARD_COLUMNS = ['todo', 'in_progress', 'done'] as const satisfies readonly ItemStatus[];
export type BoardColumn = (typeof BOARD_COLUMNS)[number];

export const boardColumnLabels: Record<BoardColumn, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
};

export const BOARD_DONE_LIMIT = 20;

export function boardColumns<T extends Rankable & Pick<Item, 'status'>>(items: T[]): Record<BoardColumn, T[]> {
  const open = sortByRank(items.filter((i) => i.status === 'todo' || i.status === 'in_progress'));
  const done = items
    .filter((i) => i.status === 'done')
    .sort((a, b) => b.startAt - a.startAt)
    .slice(0, BOARD_DONE_LIMIT);
  return {
    todo: open.filter((i) => i.status === 'todo'),
    in_progress: open.filter((i) => i.status === 'in_progress'),
    done,
  };
}
