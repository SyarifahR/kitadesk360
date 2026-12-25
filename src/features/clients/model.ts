import type { Client } from './logic';

export const CLIENT_SCHEMA_VERSION = 1;

type Data = Record<string, unknown> | undefined;

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function millis(value: unknown): number | null {
  return value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function' ? (value.toMillis() as number) : null;
}

export function parseClient(id: string, data: Data): Client | null {
  const name = text(data?.name);
  const createdBy = text(data?.createdBy);
  if (!data || !name || !createdBy) return null;
  return {
    id,
    name,
    company: text(data.company),
    phone: text(data.phone),
    email: text(data.email),
    notes: text(data.notes) ?? '',
    createdBy,
    createdAt: millis(data.createdAt),
  };
}
