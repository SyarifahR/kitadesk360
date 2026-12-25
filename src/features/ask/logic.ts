import type { ChipTone, IconName } from '@/components';
import { buildTeamDay } from '@/features/dashboard/logic';
import { shortDate } from '@/features/deals/format';
import { conversion, isLate, OPEN_STAGES, resultOf, resultsByPerson, stageLabels, sumValue, toColumns, type Deal, type Stage } from '@/features/deals/logic';
import { matchesWhen } from '@/features/items/filters';
import { compareByTime, formatWhen, hasAccepted, isDoneFor, isOpen, isOverdue, isTheirWork, type Item } from '@/features/items/logic';
import { lineText, measureLabels, percentOf, statusLabels, type Overall } from '@/features/kpi/logic';
import { statusTones } from '@/features/kpi/tone';
import type { Member } from '@/features/organisation/model';
import { formatMoney } from '@/lib/money';
import { monthLabel, shiftMonth } from '@/lib/month';

export const QUESTIONS = ['today', 'overdue', 'meetings', 'busy', 'behind', 'won', 'deals', 'late'] as const;
export type Question = (typeof QUESTIONS)[number];

export const questionLabels: Record<Question, string> = {
  today: 'What is on today?',
  overdue: 'What is overdue?',
  meetings: 'Which meetings are coming up?',
  busy: 'Who has the most work?',
  behind: 'Who is behind on KPI?',
  won: 'How much have we won?',
  deals: 'How are the deals going?',
  late: 'Which deals are late?',
};

export const shortLabels: Record<Question, string> = {
  today: 'What’s on today?',
  overdue: 'What’s overdue?',
  meetings: 'Next meetings?',
  busy: 'Who is busiest?',
  behind: 'Behind on KPI?',
  won: 'How much won?',
  deals: 'Open deals?',
  late: 'Late deals?',
};

export const questionIcons: Record<Question, IconName> = {
  today: 'today',
  overdue: 'warning-amber',
  meetings: 'groups',
  busy: 'bar-chart',
  behind: 'flag',
  won: 'payments',
  deals: 'view-column',
  late: 'schedule',
};

export type Source = 'items' | 'month' | 'deals';

export const questionSource: Record<Question, Source> = {
  today: 'items',
  overdue: 'items',
  meetings: 'items',
  busy: 'items',
  behind: 'month',
  won: 'month',
  deals: 'deals',
  late: 'deals',
};

export const MONTHS_BACK = 5;

export function isQuestion(value: string | undefined): value is Question {
  return (QUESTIONS as readonly string[]).includes(value ?? '');
}

export function monthOptions(thisMonth: string): { value: string; label: string }[] {
  return Array.from({ length: MONTHS_BACK + 1 }, (_, i) => shiftMonth(thisMonth, -i)).map((value) => ({ value, label: monthLabel(value) }));
}

export function isOpenStage(value: string | undefined): value is Stage {
  return (OPEN_STAGES as readonly string[]).includes(value ?? '');
}

export type Target =
  | { kind: 'item'; id: string }
  | { kind: 'deal'; id: string }
  | { kind: 'kpi'; uid: string }
  | { kind: 'person'; uid: string }
  | { kind: 'stage'; stage: Stage };

export type AnswerRow = {
  key: string;
  title: string;
  detail: string;
  value?: string;
  chip?: { label: string; tone: ChipTone };
  alert?: boolean;
  target?: Target;
};

export type Answer = { headline: string; rows: AnswerRow[] };

export type People = { members: Member[]; myUid: string; person: string | null };

function nameOf({ members, myUid }: People, uid: string): string {
  return uid === myUid ? 'You' : (members.find((m) => m.uid === uid)?.fullName ?? 'Former team member');
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const be = (name: string) => (name === 'You' ? 'You are' : `${name} is`);
const have = (name: string) => (name === 'You' ? 'You have' : `${name} has`);

export function listNames(all: string[]): string {
  const names = all.map((name, i) => (i > 0 && name === 'You' ? 'you' : name));
  if (names.length < 2) return names.join('');
  if (names.length > 4) return `${names.slice(0, 3).join(', ')} and ${names.length - 3} others`;
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

function byWhom(people: People): string {
  if (!people.person) return '';
  return people.person === people.myUid ? ' by you' : ` by ${nameOf(people, people.person)}`;
}

function whose(people: People): string {
  if (!people.person) return '';
  return people.person === people.myUid ? ' for you' : ` for ${nameOf(people, people.person)}`;
}

type ItemsInput = People & { items: Item[]; now: number; timeZone: string };

function itemRow(item: Item, input: ItemsInput): AnswerRow {
  const { now, timeZone, person } = input;
  const late = isOverdue(item, now);
  const waiting = person != null && !item.legacy && !hasAccepted(item, person);
  return {
    key: item.id,
    title: item.title,
    detail: [formatWhen(item, timeZone, now), nameOf(input, item.picUid), item.clientName].filter(Boolean).join(' · '),
    chip: waiting ? { label: 'To accept', tone: 'warning' } : late ? { label: 'Overdue', tone: 'error' } : undefined,
    alert: late,
    target: { kind: 'item', id: item.id },
  };
}

export function answerItems(question: Question, input: ItemsInput): Answer {
  const { items, members, person, now, timeZone } = input;
  const open = items
    .filter((i) => isOpen(i.status) && (!person || (i.assigneeUids.includes(person) && !isDoneFor(i, person))))
    .sort(compareByTime);
  const theirs = person ? open.filter((i) => isTheirWork(i, person)) : open;
  const rows = (list: Item[]) => list.map((item) => itemRow(item, input));
  const who = whose(input);

  if (question === 'overdue') {
    const late = theirs.filter((i) => isOverdue(i, now));
    return { headline: late.length ? `${count(late.length, 'item is', 'items are')} overdue${who}.` : `Nothing is overdue${who}.`, rows: rows(late) };
  }
  if (question === 'meetings') {
    const next = theirs.filter((i) => i.type !== 'task' && matchesWhen(i, 'next7', now, timeZone));
    return {
      headline: `${next.length ? count(next.length, 'appointment or meeting', 'appointments and meetings') : 'No appointments or meetings'} in the next 7 days${who}.`,
      rows: rows(next),
    };
  }
  if (question === 'busy') {
    const { workload } = buildTeamDay(items, members, now, timeZone);
    if (person) {
      const mine = workload.find((w) => w.member.uid === person);
      const waiting = mine?.waiting ? `, and ${mine.waiting} to accept` : '';
      return { headline: `${have(nameOf(input, person))} ${count(mine?.open ?? 0, 'open item')}, ${mine?.overdue ?? 0} overdue${waiting}.`, rows: rows(open) };
    }
    const ranked = [...workload].sort((a, b) => b.open - a.open || b.overdue - a.overdue || a.member.fullName.localeCompare(b.member.fullName));
    const most = ranked[0]?.open ?? 0;
    const top = ranked.filter((w) => w.open === most).map((w) => nameOf(input, w.member.uid));
    return {
      headline: most === 0 ? 'Nobody has open work right now.' : `${listNames(top)} ${top.length > 1 || top[0] === 'You' ? 'have' : 'has'} the most work, with ${count(most, 'open item')}${top.length > 1 ? ' each' : ''}.`,
      rows: ranked.map(({ member, open: total, overdue, waiting }) => ({
        key: member.uid,
        title: nameOf(input, member.uid),
        detail: [overdue ? `${overdue} overdue` : 'Nothing overdue', waiting ? `${waiting} to accept` : null].filter(Boolean).join(' · '),
        value: `${total} open`,
        alert: overdue > 0,
        target: { kind: 'person', uid: member.uid },
      })),
    };
  }
  const today = theirs.filter((i) => matchesWhen(i, 'today', now, timeZone));
  return { headline: today.length ? `${count(today.length, 'open item')} today${who}.` : `Nothing left for today${who}.`, rows: rows(today) };
}

type MonthInput = People & {
  month: string;
  over: boolean;
  currency: string;
  closed: Deal[];
  kpis: { uid: string; overall: Overall; revenueTarget: number }[];
};

export function answerMonth(question: Question, input: MonthInput): Answer {
  const { month, over, currency, person, closed, kpis } = input;
  const label = monthLabel(month);
  const money = (amount: number) => formatMoney(amount, currency);
  const shown = kpis.filter((k) => !person || k.uid === person);

  if (question === 'won') {
    const deals = closed.filter((d) => !person || d.ownerUid === person);
    const result = resultOf(deals);
    const target = shown.reduce((sum, k) => sum + k.revenueTarget, 0);
    const rate = conversion(result);
    const lost = result.lostCount ? ` ${result.lostCount} lost, so ${rate}% of closed deals were won.` : '';
    const headline = `${money(result.won)} won in ${label}${byWhom(input)}${target ? `, of a ${money(target)} target` : ''}.${lost}`;
    if (person) {
      return {
        headline,
        rows: deals.map((d) => ({
          key: d.id,
          title: d.name,
          detail: d.clientName ?? 'No client',
          value: money(d.value),
          chip: { label: stageLabels[d.stage], tone: d.stage === 'won' ? 'success' : 'neutral' },
          target: { kind: 'deal', id: d.id },
        })),
      };
    }
    return {
      headline,
      rows: resultsByPerson(deals).map((r) => ({
        key: r.uid,
        title: nameOf(input, r.uid),
        detail: `${count(r.wonCount, 'deal')} won`,
        value: money(r.won),
        target: input.members.some((m) => m.uid === r.uid) ? { kind: 'person', uid: r.uid } : undefined,
      })),
    };
  }

  if (person) {
    const only = shown[0];
    if (!only || only.overall.part == null) return { headline: `${have(nameOf(input, person))} no targets for ${label}.`, rows: [] };
    const { status, part, lines } = only.overall;
    const name = nameOf(input, person);
    const place = status === 'onTrack' ? 'on track' : status === 'missed' ? 'short of the targets' : 'behind';
    return {
      headline: status === 'achieved' ? `${have(name)} reached every target in ${label}.` : `${be(name)} ${place} in ${label}, at ${percentOf(part ?? 0)}% of targets.`,
      rows: lines
        .filter((line) => line.target > 0)
        .map((line) => ({
          key: line.measure,
          title: measureLabels[line.measure],
          detail: lineText(line, currency),
          chip: { label: statusLabels[line.status], tone: statusTones[line.status] },
          target: { kind: 'kpi', uid: person },
        })),
    };
  }

  const aimed = shown.filter((k) => k.overall.part != null);
  if (aimed.length === 0) return { headline: `Nobody has targets for ${label} yet.`, rows: [] };
  const behind = aimed
    .filter((k) => k.overall.status === 'behind' || k.overall.status === 'missed')
    .sort((a, b) => (a.overall.part ?? 0) - (b.overall.part ?? 0));
  if (behind.length === 0) return { headline: `Nobody ${over ? 'fell short' : 'is behind'} in ${label}. ${count(aimed.length, 'person has', 'people have')} targets.`, rows: [] };
  const names = behind.map((k) => nameOf(input, k.uid));
  return {
    headline: over ? `${listNames(names)} fell short in ${label}.` : `${names.length === 1 ? be(names[0]) : `${listNames(names)} are`} behind in ${label}.`,
    rows: behind.map(({ uid, overall }) => ({
      key: uid,
      title: nameOf(input, uid),
      detail: overall.lines
        .filter((line) => line.status === 'behind' || line.status === 'missed')
        .map((line) => `${measureLabels[line.measure]}: ${lineText(line, currency)}`)
        .join('\n'),
      value: `${percentOf(overall.part ?? 0)}%`,
      target: { kind: 'kpi', uid },
    })),
  };
}

type DealsInput = People & { deals: Deal[]; stage: Stage | null; today: string; currency: string };

function dealRow(deal: Deal, input: DealsInput): AnswerRow {
  return {
    key: deal.id,
    title: deal.name,
    detail: [deal.expectedOn ? `Expected ${shortDate(deal.expectedOn)}` : null, nameOf(input, deal.ownerUid), deal.clientName].filter(Boolean).join(' · '),
    value: formatMoney(deal.value, input.currency),
    alert: isLate(deal, input.today),
    target: { kind: 'deal', id: deal.id },
  };
}

export function answerDeals(question: Question, input: DealsInput): Answer {
  const { person, stage, today, currency } = input;
  const open = input.deals.filter((d) => !person || d.ownerUid === person);
  const money = (amount: number) => formatMoney(amount, currency);
  const mine = whose(input);

  if (question === 'late') {
    const late = open.filter((d) => isLate(d, today)).sort((a, b) => (a.expectedOn ?? '').localeCompare(b.expectedOn ?? '') || b.value - a.value);
    return {
      headline: late.length ? `${count(late.length, 'deal is', 'deals are')} late${mine}, worth ${money(sumValue(late))}.` : `No deals are late${mine}.`,
      rows: late.map((d) => dealRow(d, input)),
    };
  }
  if (stage) {
    const { deals, total } = toColumns(open).find((c) => c.stage === stage) ?? { deals: [], total: 0 };
    return {
      headline: deals.length ? `${count(deals.length, 'deal')} in ${stageLabels[stage]}${mine}, worth ${money(total)}.` : `No deals in ${stageLabels[stage]}${mine}.`,
      rows: deals.map((d) => dealRow(d, input)),
    };
  }
  return {
    headline: open.length ? `${count(open.length, 'deal')} in progress${mine}, worth ${money(sumValue(open))}.` : `No deals in progress${mine}.`,
    rows: toColumns(open)
      .filter((c) => c.deals.length > 0)
      .map((c) => ({ key: c.stage, title: stageLabels[c.stage], detail: count(c.deals.length, 'deal'), value: money(c.total), target: { kind: 'stage', stage: c.stage } })),
  };
}
