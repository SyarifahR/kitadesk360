import { STAGES, type Deal, type Stage } from './logic';

export const DEAL_SCHEMA_VERSION = 1;

type Data = Record<string, unknown> | undefined;

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function millis(value: unknown): number | null {
  return value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function' ? (value.toMillis() as number) : null;
}

export function parseDeal(id: string, data: Data): Deal | null {
  const name = text(data?.name);
  const ownerUid = text(data?.ownerUid);
  if (!data || !name || !ownerUid || !STAGES.includes(data.stage as Stage)) return null;
  return {
    id,
    name,
    clientId: text(data.clientId),
    clientName: text(data.clientName),
    value: typeof data.value === 'number' && data.value > 0 ? data.value : 0,
    stage: data.stage as Stage,
    expectedOn: text(data.expectedOn),
    ownerUid,
    notes: text(data.notes) ?? '',
    closedAt: millis(data.closedAt),
    createdBy: text(data.createdBy) ?? ownerUid,
    createdAt: millis(data.createdAt),
  };
}
