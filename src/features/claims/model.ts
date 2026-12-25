import { CATEGORIES, STATUSES, type Category, type Claim, type ClaimStatus } from './logic';

export const CLAIM_SCHEMA_VERSION = 1;

type Data = Record<string, unknown> | undefined;

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function millis(value: unknown): number | null {
  return value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function' ? (value.toMillis() as number) : null;
}

export function parseClaim(id: string, data: Data): Claim | null {
  const uid = text(data?.uid);
  const day = text(data?.day);
  if (!data || !uid || !day || typeof data.amount !== 'number' || !STATUSES.includes(data.status as ClaimStatus)) return null;
  return {
    id,
    uid,
    category: CATEGORIES.includes(data.category as Category) ? (data.category as Category) : 'other',
    amount: Math.max(0, data.amount),
    day,
    clientId: text(data.clientId),
    clientName: text(data.clientName),
    notes: text(data.notes) ?? '',
    status: data.status as ClaimStatus,
    decidedBy: text(data.decidedBy),
    decidedAt: millis(data.decidedAt),
    reason: text(data.reason),
    createdAt: millis(data.createdAt),
  };
}
