import type { ChipTone, IconName } from '@/components';
import { shortDate } from '@/features/deals/format';
import type { Permission } from '@/features/organisation/logic';
import { leads } from '@/features/sales/visibility';
import { formatMoney, moneyText, parseMoney } from '@/lib/money';

import type { ReceiptFacts } from './scan/receiptText';

export const CATEGORIES = ['petrol', 'toll', 'parking', 'meals', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];
export const STATUSES = ['submitted', 'approved', 'rejected'] as const;
export type ClaimStatus = (typeof STATUSES)[number];
export type Decision = Exclude<ClaimStatus, 'submitted'>;

export const categoryLabels: Record<Category, string> = { petrol: 'Petrol', toll: 'Toll', parking: 'Parking', meals: 'Meals', other: 'Other' };
export const categoryIcons: Record<Category, IconName> = {
  petrol: 'local-gas-station',
  toll: 'toll',
  parking: 'local-parking',
  meals: 'restaurant',
  other: 'receipt-long',
};
export const statusLabels: Record<ClaimStatus, string> = { submitted: 'Submitted', approved: 'Approved', rejected: 'Rejected' };
export const statusTones: Record<ClaimStatus, ChipTone> = { submitted: 'warning', approved: 'success', rejected: 'error' };

export type Claim = {
  id: string;
  uid: string;
  category: Category;
  amount: number;
  day: string;
  clientId: string | null;
  clientName: string | null;
  notes: string;
  status: ClaimStatus;
  decidedBy: string | null;
  decidedAt: number | null;
  reason: string | null;
  createdAt: number | null;
};

export type ClaimDraft = {
  category: Category | null;
  amount: string;
  day: string;
  clientId: string | null;
  clientName: string;
  notes: string;
};

export type ClaimFields = Pick<Claim, 'category' | 'amount' | 'day' | 'clientId' | 'clientName' | 'notes'>;
export type ClaimErrors = Partial<Record<keyof ClaimDraft, string>>;

export const CLAIM_LIMITS = { notes: 500, reason: 300, amount: 10_000_000_000 } as const;

export function sameClaim(a: Claim, b: Claim): boolean {
  return (['category', 'amount', 'day', 'clientId', 'clientName', 'notes', 'status'] as const).every((key) => a[key] === b[key]);
}

export function newClaim(today: string): ClaimDraft {
  return { category: null, amount: '', day: today, clientId: null, clientName: '', notes: '' };
}

export function claimToDraft(claim: Claim): ClaimDraft {
  return {
    category: claim.category,
    amount: moneyText(claim.amount),
    day: claim.day,
    clientId: claim.clientId,
    clientName: claim.clientName ?? '',
    notes: claim.notes,
  };
}

export function validateClaim(draft: ClaimDraft, today: string): ClaimErrors {
  const errors: ClaimErrors = {};
  const amount = parseMoney(draft.amount);
  if (!draft.category) errors.category = 'Choose what the money was for.';
  if (!amount || amount > CLAIM_LIMITS.amount) errors.amount = 'Enter the amount you paid, for example 45 or 45.60.';
  if (!draft.day || draft.day > today) errors.day = 'Pick today or an earlier date.';
  if (draft.category === 'other' && !draft.notes.trim()) errors.notes = 'Say what it was for.';
  return errors;
}

export function draftToClaim(draft: ClaimDraft): ClaimFields {
  return {
    category: draft.category ?? 'other',
    amount: parseMoney(draft.amount) ?? 0,
    day: draft.day,
    clientId: draft.clientId,
    clientName: draft.clientName.trim() || null,
    notes: draft.notes.trim(),
  };
}

export function applyReceipt(draft: ClaimDraft, facts: ReceiptFacts, today: string): { patch: Partial<ClaimDraft>; found: string[] } {
  const patch: Partial<ClaimDraft> = {};
  const found: string[] = [];
  if (facts.amount) {
    patch.amount = moneyText(facts.amount);
    found.push('amount');
  }
  if (facts.day && facts.day <= today) {
    patch.day = facts.day;
    found.push('date');
  }
  if (facts.category && !draft.category) {
    patch.category = facts.category;
    found.push('category');
  }
  if (facts.shop && !draft.notes.trim()) {
    patch.notes = facts.shop;
    found.push('shop name');
  }
  return { patch, found };
}

export function receiptMessage(found: string[]): string {
  const missing = found.includes('amount') ? '' : ' The amount was not clear, so please type it in.';
  if (found.length === 0) return `Nothing could be read from this photo. Try a clearer one, or type the details in.`;
  const list = found.length > 1 ? `${found.slice(0, -1).join(', ')} and ${found[found.length - 1]}` : found[0];
  return `Filled in the ${list} from the receipt.${missing} Please check before you send.`;
}

export function canEditClaim(claim: Pick<Claim, 'uid' | 'status'>, uid: string): boolean {
  return claim.uid === uid && claim.status !== 'approved';
}

export function canDecide(claim: Pick<Claim, 'uid'>, uid: string, permission: Permission | null): boolean {
  return permission === 'owner' || (leads(permission) && claim.uid !== uid);
}

export function inMonth(claims: Claim[], month: string): Claim[] {
  return claims.filter((c) => c.day.startsWith(`${month}-`));
}

export function newestFirst(claims: Claim[]): Claim[] {
  return [...claims].sort((a, b) => b.day.localeCompare(a.day) || (b.createdAt ?? 0) - (a.createdAt ?? 0) || a.id.localeCompare(b.id));
}

export function oldestFirst(claims: Claim[]): Claim[] {
  return newestFirst(claims).reverse();
}

export type ClaimTotals = Record<ClaimStatus, number>;

export function totalsOf(claims: Pick<Claim, 'status' | 'amount'>[]): ClaimTotals {
  const totals: ClaimTotals = { submitted: 0, approved: 0, rejected: 0 };
  for (const c of claims) totals[c.status] += c.amount;
  return totals;
}

export type PersonClaims = { uid: string; claims: Claim[]; totals: ClaimTotals };

export function claimsByPerson(claims: Claim[]): PersonClaims[] {
  return [...new Set(claims.map((c) => c.uid))]
    .map((uid) => {
      const own = newestFirst(claims.filter((c) => c.uid === uid));
      return { uid, claims: own, totals: totalsOf(own) };
    })
    .sort((a, b) => b.totals.approved - a.totals.approved || b.totals.submitted - a.totals.submitted || a.uid.localeCompare(b.uid));
}

export function claimLine(claim: Pick<Claim, 'category' | 'amount' | 'day'>, currency: string): string {
  return `${categoryLabels[claim.category]}, ${formatMoney(claim.amount, currency)}, ${shortDate(claim.day)}`;
}
