import { canRankItem, hasEnd, withMyRank, type Item, type Schedule } from '@/features/items/logic';
import { sortByRank, ranksForMove, type RankMove } from '@/features/items/ranking';
import { clockTime } from '@/lib/clock';

import { assignColumns, MINUTES_IN_DAY, type DayBlock } from './logic';

export const DRAG_STEP_MINUTES = 5;
export const DRAG_VERTICAL_SLOP = 12;

export type DropSpot = { dayIndex: number; start: number; column: number };

type DragInput = {
  block: Pick<DayBlock, 'at' | 'length' | 'column' | 'columns'>;
  dayIndex: number;
  dayCount: number;
  dayWidth: number;
  hourHeight: number;
  dx: number;
  dy: number;
  canMove: boolean;
  canRank: boolean;
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function dropSpot({ block, dayIndex, dayCount, dayWidth, hourHeight, dx, dy, canMove, canRank }: DragInput): DropSpot {
  const spot: DropSpot = { dayIndex, start: block.at, column: block.column };
  if (canMove && dy !== 0) {
    const moved = Math.round((block.at + (dy / hourHeight) * 60) / DRAG_STEP_MINUTES) * DRAG_STEP_MINUTES;
    const latest = Math.floor((MINUTES_IN_DAY - 1 - block.length) / DRAG_STEP_MINUTES) * DRAG_STEP_MINUTES;
    spot.start = clamp(moved, 0, Math.max(0, latest));
  }
  if (dayWidth <= 0) return spot;
  const centre = dayIndex * dayWidth + ((block.column + 0.5) / block.columns) * dayWidth + dx;
  if (canMove) spot.dayIndex = clamp(Math.floor(centre / dayWidth), 0, dayCount - 1);
  if (canRank && spot.dayIndex === dayIndex && spot.start === block.at) {
    spot.column = clamp(Math.floor(((centre - dayIndex * dayWidth) / dayWidth) * block.columns), 0, block.columns - 1);
  }
  return spot;
}

export function scheduleAt(item: Pick<Item, 'type'>, length: number, date: string, start: number): Schedule {
  return { date, startTime: clockTime(start), endTime: clockTime(start + (hasEnd(item.type) ? length : 60)) };
}

export function ranksForColumn(cluster: DayBlock[], id: string, column: number, uid: string): RankMove<Item>[] {
  const byId = new Map(cluster.map((b) => [b.item.id, b]));
  const list = sortByRank(cluster.map((b) => withMyRank(b.item, uid)));
  const from = list.findIndex((i) => i.id === id);
  const current = byId.get(id);
  if (from < 0 || !current || current.column === column) return [];
  const choices = list.map((_, to) => to).filter((to) => to !== from).sort((a, b) => Math.abs(a - from) - Math.abs(b - from));
  for (const to of choices) {
    const order = list.filter((_, i) => i !== from);
    order.splice(to, 0, list[from]);
    const trial = order.map((i) => ({ ...(byId.get(i.id) as DayBlock) }));
    assignColumns(trial);
    if (trial.find((b) => b.item.id === id)?.column !== column) continue;
    const ranks = ranksForMove(list, from, to, (i) => canRankItem(i, uid));
    const values = new Map(ranks.map((r) => [r.item.id, r.value]));
    const after = sortByRank(list.map((i) => ({ ...i, sortOrder: values.get(i.id) ?? i.sortOrder }))).map((i) => ({ ...(byId.get(i.id) as DayBlock) }));
    assignColumns(after);
    return after.find((b) => b.item.id === id)?.column === column ? ranks : [];
  }
  return [];
}
