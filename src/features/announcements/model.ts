import type { Announcement } from './logic';

export const ANNOUNCEMENT_SCHEMA_VERSION = 1;

type Data = Record<string, unknown> | undefined;

function millis(value: unknown): number | null {
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') return value.toMillis() as number;
  return null;
}

export function parseAnnouncement(id: string, data: Data): Announcement | null {
  if (!data || typeof data.authorUid !== 'string' || typeof data.title !== 'string' || typeof data.text !== 'string') return null;
  return {
    id,
    authorUid: data.authorUid,
    title: data.title,
    text: data.text,
    createdAt: millis(data.createdAt),
    edited: data.editedAt != null,
  };
}

export function parseReadAt(data: Data): number | null {
  return millis(data?.at);
}
