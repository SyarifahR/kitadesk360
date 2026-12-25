import { applyFilters, groupItems, type ItemFilters, type ItemGroup } from './filters';
import { awaitingUids, compareByTime, forMe, hasAccepted, isAwaiting, isOpen, isOverdue, type Item } from './logic';
import { sortByRank } from './ranking';

export type Scope = 'mine' | 'team';

export type TaskListInput = {
  scope: Scope;
  showClosed: boolean;
  open: Item[] | null;
  closed: Item[] | null;
  uid: string;
  hiddenId: string | null;
  filters: ItemFilters;
  now: number;
  timeZone: string;
  nameOf: (uid: string) => string | undefined;
};

export type TaskListData = {
  loading: boolean;
  total: number;
  openCount: number;
  overdue: number;
  ranked: Item[];
  groups: ItemGroup[];
  forMe: Item[];
  forOthers: Item[];
};

export function buildTaskList(input: TaskListInput): TaskListData {
  const { scope, showClosed, open, closed, uid, hiddenId, filters, now, timeZone, nameOf } = input;
  const mine = scope === 'mine';
  const loading = !open || (showClosed && !closed);
  const own = (list: Item[]) => (mine ? list.map((i) => forMe(i, uid)) : list);
  const source = loading
    ? []
    : showClosed
      ? [...own(closed ?? []), ...(mine ? own(open).filter((i) => i.status === 'done') : [])]
      : own(open).filter((i) => isOpen(i.status));
  const visible = applyFilters(
    source.filter((i) => i.id !== hiddenId && (!mine || hasAccepted(i, uid))),
    filters,
    now,
    timeZone,
  );
  const stillOpen = visible.filter((i) => isOpen(i.status));
  const ranking = mine && !showClosed;
  const waiting = ranking && open ? open.filter((i) => i.id !== hiddenId && !i.legacy) : [];

  return {
    loading,
    total: visible.length,
    openCount: stillOpen.length,
    overdue: showClosed ? 0 : stillOpen.filter((i) => isOverdue(i, now)).length,
    ranked: ranking ? sortByRank(visible) : [],
    groups: ranking
      ? []
      : groupItems(visible, mine ? 'date' : 'person', {
          now,
          timeZone,
          closed: showClosed,
          myUid: uid,
          nameOf: (u) => (u === uid ? `${nameOf(u) ?? 'You'} (you)` : nameOf(u)),
          onlyPeople: mine ? [uid] : [],
        }),
    forMe: waiting.filter((i) => isAwaiting(i, uid)).sort(compareByTime),
    forOthers: waiting.filter((i) => i.createdBy === uid && awaitingUids(i).some((u) => u !== uid)).sort(compareByTime),
  };
}

export function taskListSummary(list: TaskListData, showClosed: boolean): string {
  if (list.loading) return 'Appointments, meetings and tasks';
  if (showClosed) return `${list.total} finished`;
  return [
    `${list.openCount} open`,
    list.overdue ? `${list.overdue} overdue` : null,
    list.forMe.length ? `${list.forMe.length} waiting for you` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export type ShownGroup = ItemGroup & { shown: Item[] };

export function firstRows(groups: ItemGroup[], collapsed: string[], limit: number): ShownGroup[] {
  const result: ShownGroup[] = [];
  let left = limit;
  for (const group of groups) {
    if (left <= 0) break;
    const shown = collapsed.includes(group.key) ? [] : group.items.slice(0, left);
    left -= shown.length;
    result.push({ ...group, shown });
  }
  return result;
}
