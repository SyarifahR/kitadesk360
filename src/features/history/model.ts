import { ITEM_TYPES, VISIBILITIES } from '@/features/items/logic';

import { activityVerbs, type Activity } from './logic';

function oneOf<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (list as readonly string[]).includes(value);
}

export function parseActivity(id: string, data: Record<string, unknown> | undefined): Activity | null {
  if (!data) return null;
  const { actorUid, action, itemId, itemType, itemTitle, visibility, summary, createdAt } = data;
  if (typeof actorUid !== 'string' || typeof itemId !== 'string') return null;
  if (!oneOf(Object.keys(activityVerbs) as Activity['action'][], action) || !oneOf(ITEM_TYPES, itemType)) return null;
  const stamp = createdAt as { toMillis?: () => number } | null | undefined;
  return {
    id,
    actorUid,
    action,
    itemId,
    itemType,
    itemTitle: typeof itemTitle === 'string' ? itemTitle : '',
    visibility: oneOf(VISIBILITIES, visibility) ? visibility : 'team',
    summary: typeof summary === 'string' ? summary : '',
    createdAt: typeof stamp?.toMillis === 'function' ? stamp.toMillis() : null,
  };
}
