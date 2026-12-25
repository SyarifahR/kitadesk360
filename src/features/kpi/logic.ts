import { conversion, resultOf, type Deal } from '@/features/deals/logic';
import type { Item } from '@/features/items/logic';
import { formatMoney, moneyText, parseMoney } from '@/lib/money';
import { monthOf, shiftMonth } from '@/lib/month';

export const MEASURES = ['revenue', 'deals', 'leads', 'meetings', 'followUps'] as const;
export type Measure = (typeof MEASURES)[number];
export type Numbers = Record<Measure, number>;

export const measureLabels: Record<Measure, string> = {
  revenue: 'Revenue won',
  deals: 'Deals won',
  leads: 'New leads',
  meetings: 'Meetings held',
  followUps: 'Follow-ups done',
};

export const measureHints: Record<Measure, string> = {
  revenue: 'The value of deals won in the month.',
  deals: 'Deals moved to Won in the month.',
  leads: 'New deals added in the month.',
  meetings: 'Appointments and meetings marked done.',
  followUps: 'Tasks with a client marked done.',
};

export const NO_NUMBERS: Numbers = { revenue: 0, deals: 0, leads: 0, meetings: 0, followUps: 0 };
export const MAX_COUNT = 10_000;

export type Targets = { uid: string; month: string; targets: Numbers | null; proposal: Numbers | null };

export type Status = 'achieved' | 'onTrack' | 'behind' | 'missed' | 'ahead' | 'none';

export const statusLabels: Record<Status, string> = {
  achieved: 'Achieved',
  onTrack: 'On track',
  behind: 'Behind',
  missed: 'Not reached',
  ahead: 'Not started',
  none: 'No target',
};

export type Progress = Numbers & { won: number; lost: number; conversion: number | null };

export type MonthData = { month: string; timeZone: string; closed: Deal[]; created: Deal[]; done: Item[] };

export function progressOf(uid: string, { month, timeZone, closed, created, done }: MonthData): Progress {
  const inMonth = (ms: number | null) => ms != null && monthOf(ms, timeZone) === month;
  const result = resultOf(closed.filter((d) => d.ownerUid === uid && inMonth(d.closedAt)));
  const items = done.filter((i) => i.picUid === uid && i.status === 'done' && i.visibility === 'team' && inMonth(i.startAt));
  return {
    revenue: result.won,
    deals: result.wonCount,
    leads: created.filter((d) => d.ownerUid === uid && inMonth(d.createdAt)).length,
    meetings: items.filter((i) => i.type !== 'task').length,
    followUps: items.filter((i) => i.type === 'task' && (i.clientId != null || i.clientName != null)).length,
    won: result.wonCount,
    lost: result.lostCount,
    conversion: conversion(result),
  };
}

function weekday(month: string, day: number): number {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1, day)).getUTCDay() || 7;
}

export function monthShare(month: string, today: string, workDays: readonly number[]): number {
  const thisMonth = today.slice(0, 7);
  if (month < thisMonth) return 1;
  if (month > thisMonth) return 0;
  const [year, number] = month.split('-').map(Number);
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const days = Array.from({ length }, (_, i) => i + 1);
  const working = days.filter((d) => workDays.includes(weekday(month, d)));
  const counted = working.length ? working : days;
  return counted.filter((d) => d < Number(today.slice(8, 10))).length / counted.length;
}

export type Pace = { share: number; when: 'past' | 'now' | 'later' };

export function paceOf(month: string, today: string, workDays: readonly number[]): Pace {
  const thisMonth = today.slice(0, 7);
  return { share: monthShare(month, today, workDays), when: month < thisMonth ? 'past' : month > thisMonth ? 'later' : 'now' };
}

export function statusOf(measure: Measure, value: number, target: number, pace: Pace): Status {
  if (target <= 0) return 'none';
  if (value >= target) return 'achieved';
  if (pace.when === 'later') return 'ahead';
  if (pace.when === 'past') return 'missed';
  const due = target * pace.share;
  return value >= (measure === 'revenue' ? due : Math.floor(due)) ? 'onTrack' : 'behind';
}

export type Line = { measure: Measure; value: number; target: number; part: number; status: Status };
export type Overall = { lines: Line[]; part: number | null; status: Status };

export function scoreOf(progress: Numbers, targets: Numbers | null, pace: Pace): Overall {
  const lines = MEASURES.map((measure): Line => {
    const target = targets?.[measure] ?? 0;
    const value = progress[measure];
    return { measure, value, target, part: target > 0 ? Math.min(1, value / target) : 0, status: statusOf(measure, value, target, pace) };
  });
  const aimed = lines.filter((l) => l.target > 0);
  if (aimed.length === 0) return { lines, part: null, status: 'none' };
  const has = (status: Status) => aimed.some((l) => l.status === status);
  const status: Status = aimed.every((l) => l.status === 'achieved')
    ? 'achieved'
    : has('ahead')
      ? 'ahead'
      : has('missed')
        ? 'missed'
        : has('behind')
          ? 'behind'
          : 'onTrack';
  return { lines, part: aimed.reduce((sum, l) => sum + l.part, 0) / aimed.length, status };
}

export function percentOf(part: number): number {
  return part >= 1 ? 100 : Math.min(99, Math.round(part * 100));
}

export function measureText(measure: Measure, value: number, currency: string): string {
  return measure === 'revenue' ? formatMoney(value, currency) : String(value);
}

export function lineText({ measure, value, target }: Pick<Line, 'measure' | 'value' | 'target'>, currency: string): string {
  const now = measureText(measure, value, currency);
  return target > 0 ? `${now} of ${measureText(measure, target, currency)}` : now;
}

export type Ranked<T> = T & { place: number | null };

export function rankPeople<T extends { name: string; revenue: number; overall: Overall }>(people: T[]): Ranked<T>[] {
  const score = (p: T) => p.overall.part ?? -1;
  const sorted = [...people].sort((a, b) => score(b) - score(a) || b.revenue - a.revenue || a.name.localeCompare(b.name));
  return sorted.map((p) => ({
    ...p,
    place: p.overall.part == null ? null : 1 + sorted.filter((o) => score(o) > score(p) || (score(o) === score(p) && o.revenue > p.revenue)).length,
  }));
}

export type TargetDraft = Record<Measure, string>;
export type TargetErrors = Partial<Record<Measure, string>>;

export function targetsToDraft(numbers: Numbers | null): TargetDraft {
  const text = (measure: Measure) => {
    const value = numbers?.[measure] ?? 0;
    if (!value) return '';
    return measure === 'revenue' ? moneyText(value) : String(value);
  };
  return { revenue: text('revenue'), deals: text('deals'), leads: text('leads'), meetings: text('meetings'), followUps: text('followUps') };
}

export function parseCount(text: string): number | null {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  if (!/^\d{1,6}$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value <= MAX_COUNT ? value : null;
}

export function readTargets(draft: TargetDraft): { numbers: Numbers | null; errors: TargetErrors; empty: boolean } {
  const errors: TargetErrors = {};
  const numbers = { ...NO_NUMBERS };
  for (const measure of MEASURES) {
    const text = draft[measure];
    const value = measure === 'revenue' ? (text.trim() ? parseMoney(text) : 0) : parseCount(text);
    if (value == null) errors[measure] = measure === 'revenue' ? 'Enter an amount, for example 20000.' : `Enter a whole number up to ${MAX_COUNT}.`;
    else numbers[measure] = value;
  }
  const bad = Object.keys(errors).length > 0;
  return { numbers: bad ? null : numbers, errors, empty: !bad && MEASURES.every((m) => numbers[m] === 0) };
}

export function latestTargetMonth(thisMonth: string): string {
  return shiftMonth(thisMonth, 1);
}
