import type { ChatChannel, ChatMessage, ChatRead } from './logic';

export const CHAT_SCHEMA_VERSION = 1;

type Data = Record<string, unknown> | undefined;

function millis(value: unknown): number | null {
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') return value.toMillis() as number;
  return null;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v.length > 0) : [];
}

export function parseRead(value: unknown): ChatRead | null {
  if (!value || typeof value !== 'object') return null;
  const { count, at } = value as Record<string, unknown>;
  return typeof count === 'number' ? { count, at: millis(at) } : null;
}

export function parseChannel(id: string, data: Data): ChatChannel | null {
  if (!data || (data.kind !== 'team' && data.kind !== 'dm') || typeof data.count !== 'number') return null;
  const reads = data.reads && typeof data.reads === 'object' ? Object.entries(data.reads) : [];
  return {
    id,
    kind: data.kind,
    memberUids: strings(data.memberUids),
    count: data.count,
    lastText: typeof data.lastText === 'string' ? data.lastText : '',
    lastAuthorUid: typeof data.lastAuthorUid === 'string' ? data.lastAuthorUid : '',
    lastAt: millis(data.lastAt),
    createdAt: millis(data.createdAt),
    reads: Object.fromEntries(
      reads.flatMap(([uid, value]) => {
        const read = parseRead(value);
        return read ? [[uid, read]] : [];
      }),
    ),
  };
}

export function parseMessage(id: string, data: Data): ChatMessage | null {
  if (!data || typeof data.authorUid !== 'string' || typeof data.text !== 'string') return null;
  return {
    id,
    authorUid: data.authorUid,
    text: data.text,
    mentions: strings(data.mentions),
    edited: data.edited === true,
    deleted: data.deleted === true,
    createdAt: millis(data.createdAt),
  };
}
