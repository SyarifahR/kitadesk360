import { useEffect, useState } from 'react';

import { listenToClosedItems, listenToOpenItems } from './api';
import type { Item } from './logic';

type Query = { key: string; items: Item[] | null; error: boolean };

export function useItemsQuery(orgId: string | null, uid: string | null, kind: 'open' | 'closed', enabled: boolean) {
  const key = `${orgId}:${uid}:${kind}`;
  const [result, setResult] = useState<Query>({ key: '', items: null, error: false });

  useEffect(() => {
    if (!orgId || !uid || !enabled) return undefined;
    const onItems = (list: Item[]) => setResult({ key, items: list, error: false });
    const onError = () => setResult({ key, items: null, error: true });
    return kind === 'open' ? listenToOpenItems(orgId, uid, onItems, onError) : listenToClosedItems(orgId, uid, onItems, onError);
  }, [orgId, uid, kind, enabled, key]);

  const current = enabled && result.key === key;
  return { items: current ? result.items : null, error: current && result.error };
}
