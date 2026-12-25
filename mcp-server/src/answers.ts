import { buildTeamDay } from '@/features/dashboard/logic';
import { closedIn, conversion, isClosed, isLate, resultOf, resultsByPerson, stageLabels, sumValue, toColumns, type Deal } from '@/features/deals/logic';
import {
  awaitingUids,
  compareByTime,
  dateKey,
  formatWhen,
  isDoneFor,
  isOpen,
  isOverdue,
  priorityLabels,
  statusLabels as itemStatusLabels,
  typeLabels,
  type Item,
} from '@/features/items/logic';
import { lineText, measureLabels, paceOf, percentOf, progressOf, rankPeople, scoreOf, statusLabels, type Status } from '@/features/kpi/logic';
import { permissionLabel } from '@/features/organisation/logic';
import type { Member } from '@/features/organisation/model';
import { formatMoney } from '@/lib/money';
import { isMonth, monthLabel, shiftMonth } from '@/lib/month';
import { formatIn } from '@/lib/zone';

import { TeamError } from './errors';
import type { MonthRecords, Source, Team } from './source';

const DAY = 24 * 60 * 60 * 1000;
const MAX_ROWS = 40;
const MAX_TEXT = 120;
const NEXT_MEETINGS = 5;

export const KPI_FILTERS = ['achieved', 'on_track', 'behind', 'no_target'] as const;
export type KpiFilter = (typeof KPI_FILTERS)[number];

const FILTER_STATUSES: Record<KpiFilter, Status[]> = {
  achieved: ['achieved'],
  on_track: ['onTrack'],
  behind: ['behind', 'missed'],
  no_target: ['none'],
};

export function clean(text: string): string {
  const flat = text.replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ').replace(/"/g, "'").trim();
  return flat.length > MAX_TEXT ? `${flat.slice(0, MAX_TEXT - 1)}…` : flat;
}

const quoted = (text: string) => `"${clean(text)}"`;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function nameIn(members: Member[], uid: string): string {
  const found = members.find((m) => m.uid === uid);
  return found ? clean(found.fullName) : 'Former team member';
}

export function findPerson(members: Member[], text: string): Member {
  const wanted = text.trim().replace(/^@/, '').toLowerCase();
  const exact = members.filter((m) => m.username.toLowerCase() === wanted || m.fullName.toLowerCase() === wanted);
  const found = exact.length > 0 ? exact : members.filter((m) => wanted && m.fullName.toLowerCase().includes(wanted));
  if (found.length === 1) return found[0];
  const names = (list: Member[]) => list.map((m) => `${clean(m.fullName)} (@${clean(m.username)})`).join(', ');
  if (found.length > 1) throw new TeamError(`More than one person matches ${quoted(text)}: ${names(found)}. Use the username.`);
  throw new TeamError(`Nobody in the team is called ${quoted(text)}. The team is: ${names(members)}.`);
}

function rows(lines: string[]): string[] {
  return lines.length > MAX_ROWS ? [...lines.slice(0, MAX_ROWS), `... and ${lines.length - MAX_ROWS} more.`] : lines;
}

function itemLine(item: Item, { org, members }: Team, now: number): string {
  const others = item.assigneeUids.filter((uid) => uid !== item.picUid);
  const waiting = item.legacy ? [] : awaitingUids(item);
  return [
    `- ${quoted(item.title)}`,
    typeLabels[item.type],
    formatWhen(item, org.timeZone, now),
    `PIC ${nameIn(members, item.picUid)}`,
    others.length > 0 ? `with ${others.map((uid) => nameIn(members, uid)).join(', ')}` : '',
    item.clientName ? `client ${quoted(item.clientName)}` : '',
    item.location ? `at ${quoted(item.location)}` : '',
    `${priorityLabels[item.priority]} priority`,
    itemStatusLabels[item.status],
    waiting.length > 0 ? `waiting for ${waiting.map((uid) => nameIn(members, uid)).join(', ')} to accept` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function dealLine(deal: Deal, { org, members }: Team, today: string): string {
  return [
    `- ${quoted(deal.name)}`,
    formatMoney(deal.value, org.currency),
    deal.clientName ? `client ${quoted(deal.clientName)}` : '',
    `PIC ${nameIn(members, deal.ownerUid)}`,
    isClosed(deal.stage) ? stageLabels[deal.stage] : deal.expectedOn ? `expected ${deal.expectedOn}${isLate(deal, today) ? ' (late)' : ''}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function pickMonth(month: string | undefined, today: string): string {
  const thisMonth = today.slice(0, 7);
  if (month === undefined) return thisMonth;
  if (!isMonth(month)) throw new TeamError('Write the month as year and month, for example 2026-12.');
  if (month > shiftMonth(thisMonth, 1)) throw new TeamError('Pick this month, next month or an earlier month.');
  return month;
}

function kpisOf(team: Team, records: MonthRecords, month: string, today: string) {
  const { org, members } = team;
  const pace = paceOf(month, today, org.workingHours.days);
  return rankPeople(
    members.map((member) => {
      const saved = records.targets.find((t) => t.uid === member.uid) ?? null;
      const progress = progressOf(member.uid, { month, timeZone: org.timeZone, ...records });
      return { member, name: member.fullName, revenue: progress.revenue, progress, saved, overall: scoreOf(progress, saved?.targets ?? null, pace) };
    }),
  );
}

export async function teamSummary(source: Source, now: number): Promise<string> {
  const [team, items, deals] = await Promise.all([source.team(), source.openItems(), source.openDeals()]);
  const { org, me, members } = team;
  const today = dateKey(now, org.timeZone);
  const month = today.slice(0, 7);
  const records = await source.month(month);
  const day = buildTeamDay(items, members, now, org.timeZone);
  const people = kpisOf(team, records, month, today);
  const won = resultOf(closedIn(records.closed, month, org.timeZone));
  const goal = people.reduce((sum, p) => sum + (p.saved?.targets?.revenue ?? 0), 0);
  const statuses = (['achieved', 'onTrack', 'behind', 'none'] as const)
    .map((status) => ({ status, names: people.filter((p) => p.overall.status === status).map((p) => clean(p.name)) }))
    .filter((s) => s.names.length > 0)
    .map((s) => `${statusLabels[s.status]}: ${s.names.join(', ')}`);
  return [
    `${clean(org.name)} on ${formatIn(now, org.timeZone, 'EEE d MMM yyyy')}, ${formatIn(now, org.timeZone, 'h:mm a')} (${org.timeZone})`,
    `${count(members.length, 'person', 'people')}, seen as ${clean(me.fullName)} (${permissionLabel(me.permission)})`,
    '',
    `Open items: ${day.open} (${day.today} today, ${day.week} from today to Sunday, ${day.overdue} overdue)`,
    ...day.workload.map((w) => `- ${workloadText(w)}`),
    '',
    `Next 7 days: ${count(day.upcoming.length, 'appointment or meeting', 'appointments and meetings')}${day.upcoming.length > NEXT_MEETINGS ? `, the first ${NEXT_MEETINGS}:` : ''}`,
    ...day.upcoming.slice(0, NEXT_MEETINGS).map((item) => itemLine(item, team, now)),
    '',
    `Sales in ${monthLabel(month)}: ${formatMoney(won.won, org.currency)} won${goal > 0 ? ` of a ${formatMoney(goal, org.currency)} target` : ''}, ${count(won.wonCount, 'deal')} won, ${won.lostCount} lost`,
    `Deals in progress: ${deals.length}, worth ${formatMoney(sumValue(deals), org.currency)}`,
    `KPIs in ${monthLabel(month)}. ${statuses.join('. ')}`,
  ].join('\n');
}

export async function listOverdue(source: Source, now: number, { person }: { person?: string } = {}): Promise<string> {
  const [team, items] = await Promise.all([source.team(), source.openItems()]);
  const who = person === undefined ? null : findPerson(team.members, person);
  const late = items
    .filter((i) => isOverdue(i, now) && (!who || (i.assigneeUids.includes(who.uid) && !isDoneFor(i, who.uid))))
    .sort(compareByTime);
  const whose = who ? ` for ${clean(who.fullName)}` : '';
  if (late.length === 0) return `Nothing is overdue${whose}.`;
  return [`${count(late.length, 'overdue item')}${whose}, oldest first:`, ...rows(late.map((item) => itemLine(item, team, now)))].join('\n');
}

export async function upcomingMeetings(source: Source, now: number, { days = 7, person }: { days?: number; person?: string } = {}): Promise<string> {
  const [team, items] = await Promise.all([source.team(), source.openItems()]);
  const who = person === undefined ? null : findPerson(team.members, person);
  const next = items
    .filter((i) => isOpen(i.status) && i.type !== 'task' && i.startAt >= now && i.startAt < now + days * DAY)
    .filter((i) => !who || i.assigneeUids.includes(who.uid))
    .sort(compareByTime);
  const when = `in the next ${count(days, 'day')}${who ? ` for ${clean(who.fullName)}` : ''}`;
  if (next.length === 0) return `No appointments or meetings ${when}.`;
  return [`${count(next.length, 'appointment or meeting', 'appointments and meetings')} ${when}:`, ...rows(next.map((item) => itemLine(item, team, now)))].join('\n');
}

function workloadText({ member, open, overdue, waiting }: ReturnType<typeof buildTeamDay>['workload'][number]): string {
  return `${clean(member.fullName)}: ${count(open, 'open item')}, ${overdue} overdue${waiting > 0 ? `, ${waiting} waiting to be accepted` : ''}`;
}

export async function memberWorkload(source: Source, now: number, { person }: { person?: string } = {}): Promise<string> {
  const [team, items] = await Promise.all([source.team(), source.openItems()]);
  const { org, members } = team;
  const who = person === undefined ? null : findPerson(members, person);
  const { workload } = buildTeamDay(items, members, now, org.timeZone);
  if (!who) return ['Open work per person, most overdue first:', ...rows(workload.map((w) => `- ${workloadText(w)}`))].join('\n');
  const theirs = items.filter((i) => isOpen(i.status) && i.assigneeUids.includes(who.uid) && !isDoneFor(i, who.uid)).sort(compareByTime);
  return [...workload.filter((w) => w.member.uid === who.uid).map(workloadText), ...rows(theirs.map((item) => itemLine(item, team, now)))].join('\n');
}

export async function kpiStatus(source: Source, now: number, { person, month, status }: { person?: string; month?: string; status?: KpiFilter } = {}): Promise<string> {
  const team = await source.team();
  const { org, members } = team;
  const today = dateKey(now, org.timeZone);
  const chosen = pickMonth(month, today);
  const who = person === undefined ? null : findPerson(members, person);
  const all = kpisOf(team, await source.month(chosen), chosen, today);
  const shown = all.filter((p) => (!who || p.member.uid === who.uid) && (!status || FILTER_STATUSES[status].includes(p.overall.status)));
  const pace = paceOf(chosen, today, org.workingHours.days);
  const title = `KPIs for ${monthLabel(chosen)}${pace.when === 'now' ? `, with ${percentOf(pace.share)}% of the working days before today` : ''}:`;
  if (shown.length === 0) return `${title}\nNobody matches.`;
  return [
    title,
    ...shown.flatMap((p) => {
      const { overall, progress, saved } = p;
      const rate = progress.conversion == null ? '' : ` · conversion ${progress.conversion}% (${progress.won} won, ${progress.lost} lost)`;
      return [
        `${clean(p.name)}: ${statusLabels[overall.status]}${overall.part == null ? '' : `, ${percentOf(overall.part)}% of targets`}${rate}`,
        ...overall.lines.map((line) => `- ${measureLabels[line.measure]}: ${lineText(line, org.currency)}${line.target > 0 ? ` (${statusLabels[line.status]})` : ''}`),
        ...(saved?.proposal ? ['- Has proposed new targets that still need an answer'] : []),
      ];
    }),
  ].join('\n');
}

export async function pipelineSummary(source: Source, now: number, { person, month }: { person?: string; month?: string } = {}): Promise<string> {
  const [team, deals] = await Promise.all([source.team(), source.openDeals()]);
  const { org, members } = team;
  const today = dateKey(now, org.timeZone);
  const chosen = pickMonth(month, today);
  const who = person === undefined ? null : findPerson(members, person);
  const theirs = <T extends Deal>(list: T[]) => (who ? list.filter((d) => d.ownerUid === who.uid) : list);
  const open = theirs(deals);
  const closed = theirs(closedIn((await source.month(chosen)).closed, chosen, org.timeZone));
  const result = resultOf(closed);
  const rate = conversion(result);
  const late = open.filter((d) => isLate(d, today)).length;
  const money = (amount: number) => formatMoney(amount, org.currency);
  return [
    `Deals in progress${who ? ` for ${clean(who.fullName)}` : ''}: ${open.length}, worth ${money(sumValue(open))}${late > 0 ? `, ${late} past the expected date` : ''}`,
    ...toColumns(open)
      .filter((column) => !isClosed(column.stage) && column.deals.length > 0)
      .flatMap((column) => [`${stageLabels[column.stage]} (${column.deals.length}, ${money(column.total)})`, ...rows(column.deals.map((deal) => dealLine(deal, team, today)))]),
    '',
    `Closed in ${monthLabel(chosen)}: ${money(result.won)} won from ${count(result.wonCount, 'deal')}, ${result.lostCount} lost${rate == null ? '' : `, ${rate}% conversion`}`,
    ...(who ? [] : resultsByPerson(closed).map((r) => `- ${nameIn(members, r.uid)}: ${money(r.won)} from ${count(r.wonCount, 'deal')}`)),
    ...rows(closed.map((deal) => dealLine(deal, team, today))),
  ].join('\n');
}
