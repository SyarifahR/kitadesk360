import { addDays, addMinutes, format, getDay } from 'date-fns';

import { toInstant, zoned, type ItemFields } from '@/features/items/logic';
import { RANK_BASE } from '@/features/items/ranking';

import type { ClaimFields } from '@/features/claims/logic';
import { isClosed, type DealFields } from '@/features/deals/logic';
import type { Numbers } from '@/features/kpi/logic';

import { DEMO_CLIENTS, type DemoClaim, type DemoDeal, type DemoGoals, type DemoItem, type PersonKey } from './data';

export type Uids = Record<PersonKey, string>;

export const DEMO_EMAIL_DOMAIN = 'kitadesk.example';
const SAFE_DOMAIN = /@([a-z0-9-]+\.)*(example|test|invalid)$/i;

export function isSafeDemoEmail(email: string): boolean {
  return SAFE_DOMAIN.test(email.trim());
}

export function workdayKey(now: number, offset: number, timeZone: string): string {
  let day = zoned(now, timeZone);
  const step = offset < 0 ? -1 : 1;
  let left = Math.abs(offset);
  while (left > 0) {
    day = addDays(day, step);
    if (getDay(day) !== 0 && getDay(day) !== 6) left -= 1;
  }
  return format(day, 'yyyy-MM-dd');
}

export function assigneesOf(item: DemoItem): PersonKey[] {
  return [item.pic, ...(item.with ?? []).filter((p) => p !== item.pic)];
}

export function acceptersOf(item: DemoItem): PersonKey[] {
  return assigneesOf(item).filter((p) => p !== item.by && !(item.waiting ?? []).includes(p));
}

export function newItemFields(item: DemoItem, uids: Uids, now: number, timeZone: string, clientId: string | null = null): ItemFields {
  const startAt = toInstant(workdayKey(now, item.day, timeZone), item.start, timeZone);
  if (startAt == null) throw new Error(`Bad date or time in the demo item "${item.key}"`);
  const people = assigneesOf(item);
  const viewers = [...new Set([item.by, ...people, ...(item.sharedWith ?? [])])];
  return {
    type: item.type,
    title: item.title,
    notes: item.notes ?? '',
    priority: item.priority ?? 'medium',
    status: item.status ?? 'todo',
    startAt,
    endAt: item.type === 'task' ? null : addMinutes(startAt, item.minutes ?? 60).getTime(),
    picUid: uids[item.pic],
    assigneeUids: people.map((p) => uids[p]),
    visibility: item.visibility ?? 'team',
    viewerUids: viewers.map((p) => uids[p]),
    declinedUids: [],
    acceptedUids: people.includes(item.by) ? [uids[item.by]] : [],
    doneUids: [],
    rankBy: {},
    clientId,
    clientName: item.client ?? null,
    clientPhone: item.phone ?? null,
    location: item.location ?? null,
    sortOrder: 0,
  };
}

export function newDealFields(deal: DemoDeal, uids: Uids, now: number, timeZone: string, clientId: string | null): DealFields {
  const day = workdayKey(now, deal.day, timeZone);
  const closed = isClosed(deal.stage);
  return {
    name: deal.name,
    clientId,
    clientName: DEMO_CLIENTS.find((c) => c.phone === deal.phone)?.name ?? null,
    value: Math.round(deal.ringgit * 100),
    stage: deal.stage,
    expectedOn: closed ? null : day,
    ownerUid: uids[deal.by],
    notes: deal.notes ?? '',
    closedAt: closed ? toInstant(day, '12:00', timeZone) : null,
  };
}

export function newClaimFields(claim: DemoClaim, now: number, timeZone: string, clientId: string | null): ClaimFields {
  return {
    category: claim.category,
    amount: Math.round(claim.ringgit * 100),
    day: workdayKey(now, claim.day, timeZone),
    clientId,
    clientName: DEMO_CLIENTS.find((c) => c.phone === claim.phone)?.name ?? null,
    notes: claim.notes,
  };
}

export function newGoals({ ringgit, ...counts }: DemoGoals): Numbers {
  return { revenue: Math.round(ringgit * 100), ...counts };
}

export function rankValue(position: number): number {
  return RANK_BASE + (position + 1) * 1e9;
}

const DEMO_VALUES = [
  { name: 'EXPO_PUBLIC_DEMO_HEAD_EMAIL', email: 'head' },
  { name: 'EXPO_PUBLIC_DEMO_HEAD_PASSWORD' },
  { name: 'EXPO_PUBLIC_DEMO_SALES_EMAIL', email: 'sales' },
  { name: 'EXPO_PUBLIC_DEMO_SALES_PASSWORD' },
  { name: 'DEMO_TEAM_PASSWORD' },
] as const;

export function fillDemoLogins(env: string, newPassword: () => string): { env: string; added: string[] } {
  const newline = env.includes('\r\n') ? '\r\n' : '\n';
  const lines = env.split(/\r?\n/);
  const added: string[] = [];
  for (const entry of DEMO_VALUES) {
    const index = lines.findIndex((l) => l.trimStart().startsWith(`${entry.name}=`));
    if (index >= 0 && lines[index].slice(lines[index].indexOf('=') + 1).trim()) continue;
    const value = 'email' in entry ? `${entry.email}@${DEMO_EMAIL_DOMAIN}` : newPassword();
    const line = `${entry.name}=${value}`;
    if (index >= 0) lines[index] = line;
    else if (lines.at(-1) === '') lines.splice(lines.length - 1, 0, line);
    else lines.push(line);
    added.push(entry.name);
  }
  return { env: lines.join(newline), added };
}
