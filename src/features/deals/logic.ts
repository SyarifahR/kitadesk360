import { dateKey, toInstant } from '@/features/items/logic';
import type { Permission } from '@/features/organisation/logic';
import { leads } from '@/features/sales/visibility';
import { moneyText, parseMoney } from '@/lib/money';
import { monthOf } from '@/lib/month';

export const STAGES = ['lead', 'contacted', 'proposal', 'negotiation', 'won', 'lost'] as const;
export type Stage = (typeof STAGES)[number];
export const OPEN_DEAL_LIMIT = 500;
export const OPEN_STAGES = ['lead', 'contacted', 'proposal', 'negotiation'] as const satisfies readonly Stage[];
export const CLOSED_STAGES = ['won', 'lost'] as const satisfies readonly Stage[];

export const stageLabels: Record<Stage, string> = {
  lead: 'Lead',
  contacted: 'Contacted',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
};

export type Deal = {
  id: string;
  name: string;
  clientId: string | null;
  clientName: string | null;
  value: number;
  stage: Stage;
  expectedOn: string | null;
  ownerUid: string;
  notes: string;
  closedAt: number | null;
  createdBy: string;
  createdAt: number | null;
};

export type DealDraft = {
  name: string;
  clientId: string | null;
  clientName: string;
  value: string;
  stage: Stage;
  expectedOn: string;
  closedOn: string;
  ownerUid: string;
  notes: string;
};

export type ClosedAt = number | 'now' | null;
export type DealFields = Omit<Deal, 'id' | 'createdBy' | 'createdAt' | 'closedAt'> & { closedAt: ClosedAt };
export type DealErrors = Partial<Record<keyof DealDraft, string>>;

export const DEAL_LIMITS = { name: 100, notes: 2000 } as const;

export function isClosed(stage: Stage): boolean {
  return stage === 'won' || stage === 'lost';
}

export function newDeal(ownerUid: string, today: string): DealDraft {
  return { name: '', clientId: null, clientName: '', value: '', stage: 'lead', expectedOn: '', closedOn: today, ownerUid, notes: '' };
}

export function dealToDraft(deal: Deal, today: string, timeZone: string): DealDraft {
  return {
    name: deal.name,
    clientId: deal.clientId,
    clientName: deal.clientName ?? '',
    value: moneyText(deal.value),
    stage: deal.stage,
    expectedOn: deal.expectedOn ?? '',
    closedOn: deal.closedAt != null ? dateKey(deal.closedAt, timeZone) : today,
    ownerUid: deal.ownerUid,
    notes: deal.notes,
  };
}

export function validateDeal(draft: DealDraft, today: string): DealErrors {
  const errors: DealErrors = {};
  if (!draft.name.trim()) errors.name = 'Give the deal a short name.';
  if (parseMoney(draft.value) == null) errors.value = 'Enter an amount, for example 12500 or 12500.50.';
  if (!draft.ownerUid) errors.ownerUid = 'Choose the person in charge (PIC).';
  if (isClosed(draft.stage) && (!draft.closedOn || draft.closedOn > today)) errors.closedOn = 'Pick today or an earlier date.';
  return errors;
}

export function closedAtFor(stage: Stage, closedOn: string, today: string, timeZone: string, before: number | null): ClosedAt {
  if (!isClosed(stage)) return null;
  if (before != null && dateKey(before, timeZone) === closedOn) return before;
  return closedOn === today ? 'now' : toInstant(closedOn, '12:00', timeZone);
}

export function draftToDeal(draft: DealDraft, today: string, timeZone: string, before: Deal | null): DealFields {
  return {
    name: draft.name.trim(),
    clientId: draft.clientId,
    clientName: draft.clientName.trim() || null,
    value: parseMoney(draft.value) ?? 0,
    stage: draft.stage,
    expectedOn: draft.expectedOn || null,
    ownerUid: draft.ownerUid,
    notes: draft.notes.trim(),
    closedAt: closedAtFor(draft.stage, draft.closedOn, today, timeZone, before?.closedAt ?? null),
  };
}

export function canChangeDeal(deal: Pick<Deal, 'ownerUid'>, uid: string, permission: Permission | null): boolean {
  return deal.ownerUid === uid || leads(permission);
}

export function isLate(deal: Pick<Deal, 'stage' | 'expectedOn'>, today: string): boolean {
  return !isClosed(deal.stage) && deal.expectedOn != null && deal.expectedOn < today;
}

export type Column = { stage: Stage; deals: Deal[]; total: number };

export function toColumns(deals: Deal[]): Column[] {
  return STAGES.map((stage) => {
    const list = deals
      .filter((d) => d.stage === stage)
      .sort((a, b) =>
        isClosed(stage)
          ? (b.closedAt ?? 0) - (a.closedAt ?? 0)
          : (a.expectedOn ?? '9999').localeCompare(b.expectedOn ?? '9999') || b.value - a.value || a.name.localeCompare(b.name),
      );
    return { stage, deals: list, total: sumValue(list) };
  });
}

export function sumValue(deals: Pick<Deal, 'value'>[]): number {
  return deals.reduce((sum, d) => sum + d.value, 0);
}

export function closedIn(deals: Deal[], month: string, timeZone: string): Deal[] {
  return deals.filter((d) => isClosed(d.stage) && d.closedAt != null && monthOf(d.closedAt, timeZone) === month);
}

export type Result = { won: number; wonCount: number; lostCount: number };

export function resultOf(closed: Deal[]): Result {
  const won = closed.filter((d) => d.stage === 'won');
  return { won: sumValue(won), wonCount: won.length, lostCount: closed.length - won.length };
}

export function conversion({ wonCount, lostCount }: Pick<Result, 'wonCount' | 'lostCount'>): number | null {
  const all = wonCount + lostCount;
  return all ? Math.round((wonCount / all) * 100) : null;
}

export function resultsByPerson(closed: Deal[]): (Result & { uid: string })[] {
  return [...new Set(closed.map((d) => d.ownerUid))]
    .map((uid) => ({ uid, ...resultOf(closed.filter((d) => d.ownerUid === uid)) }))
    .filter((r) => r.wonCount > 0)
    .sort((a, b) => b.won - a.won);
}

export function commissionOn(won: number, rate: number): number {
  return Math.round((won * rate) / 100);
}

export function parseRate(text: string): number | null {
  const cleaned = text.trim().replace('%', '').trim();
  if (!cleaned) return 0;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(cleaned)) return null;
  const rate = Number(cleaned);
  return rate <= 100 ? rate : null;
}
