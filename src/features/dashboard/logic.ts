import { weekKeys } from '@/features/calendar/logic';
import { matchesWhen } from '@/features/items/filters';
import { compareByTime, dateKey, forMe, hasAccepted, isAwaiting, isDoneFor, isOpen, isOverdue, isTheirWork, type Item } from '@/features/items/logic';
import { sortByRank } from '@/features/items/ranking';
import type { Member } from '@/features/organisation/model';

export const DASHBOARD_ROWS = 5;

export type MyDay = {
  open: number;
  overdue: number;
  waiting: number;
  today: Item[];
  earlier: Item[];
  priorities: Item[];
};

export function buildMyDay(items: Item[], uid: string, now: number, timeZone: string): MyDay {
  const mine = items.map((i) => forMe(i, uid)).filter((i) => isOpen(i.status) && hasAccepted(i, uid));
  const today = mine.filter((i) => matchesWhen(i, 'today', now, timeZone)).sort(compareByTime);
  const overdue = mine.filter((i) => isOverdue(i, now));
  return {
    open: mine.length,
    overdue: overdue.length,
    waiting: items.filter((i) => isOpen(i.status) && !i.legacy && isAwaiting(i, uid)).length,
    today,
    earlier: overdue.filter((i) => !today.some((t) => t.id === i.id)).sort(compareByTime),
    priorities: sortByRank(mine),
  };
}

export type Workload = { member: Member; open: number; overdue: number; waiting: number; share: number };

export type TeamDay = {
  open: number;
  overdue: number;
  today: number;
  week: number;
  days: { key: string; count: number }[];
  upcoming: Item[];
  workload: Workload[];
};

export function buildTeamDay(items: Item[], members: Member[], now: number, timeZone: string): TeamDay {
  const open = items.filter((i) => isOpen(i.status));
  const count = (when: 'today' | 'week' | 'overdue') => open.filter((i) => matchesWhen(i, when, now, timeZone)).length;
  const rows = members.map((member) => {
    const theirs = open.filter((i) => i.assigneeUids.includes(member.uid) && !isDoneFor(i, member.uid));
    const accepted = theirs.filter((i) => isTheirWork(i, member.uid));
    return {
      member,
      open: accepted.length,
      overdue: accepted.filter((i) => isOverdue(i, now)).length,
      waiting: theirs.length - accepted.length,
    };
  });
  const most = Math.max(1, ...rows.map((r) => r.open));
  return {
    open: open.length,
    overdue: count('overdue'),
    today: count('today'),
    week: count('week'),
    days: weekKeys(dateKey(now, timeZone)).map((key) => ({ key, count: open.filter((i) => dateKey(i.startAt, timeZone) === key).length })),
    upcoming: open.filter((i) => i.type !== 'task' && matchesWhen(i, 'next7', now, timeZone)).sort(compareByTime),
    workload: rows
      .map((r) => ({ ...r, share: r.open / most }))
      .sort((a, b) => b.overdue - a.overdue || b.open - a.open || a.member.fullName.localeCompare(b.member.fullName)),
  };
}
