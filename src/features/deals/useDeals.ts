import { useEffect, useMemo, useState } from 'react';

import { monthRange } from '@/lib/month';

import { listenToClosedDeals, listenToDeal, listenToOpenDeals } from './api';
import { closedIn, type Deal } from './logic';

type Loaded = { key: string; deals: Deal[] | null; error: boolean };
const NOTHING: Loaded = { key: '', deals: null, error: false };

export type DealsQuery = { orgId: string; ownerUid: string | null; month: string; thisMonth: string; timeZone: string };

export function useOpenDeals(orgId: string, ownerUid: string | null) {
  const key = `${orgId}:${ownerUid}`;
  const [state, setState] = useState<Loaded>(NOTHING);
  useEffect(
    () =>
      listenToOpenDeals(
        orgId,
        ownerUid,
        (deals) => setState({ key, deals, error: false }),
        () => setState({ key, deals: null, error: true }),
      ),
    [orgId, ownerUid, key],
  );
  return state.key === key ? state : NOTHING;
}

export function useDeals({ orgId, ownerUid, month, thisMonth, timeZone }: DealsQuery) {
  const closedKey = `${orgId}:${ownerUid}:${ownerUid ? 'all' : month}:${month === thisMonth}:${timeZone}`;
  const open = useOpenDeals(orgId, ownerUid);
  const [closed, setClosed] = useState<Loaded>(NOTHING);

  const range = useMemo(() => {
    const { start, end } = monthRange(month, timeZone);
    return { start, end: month === thisMonth ? null : end };
  }, [month, thisMonth, timeZone]);

  useEffect(
    () =>
      listenToClosedDeals(
        orgId,
        ownerUid,
        range,
        (deals) => setClosed({ key: closedKey, deals, error: false }),
        () => setClosed({ key: closedKey, deals: null, error: true }),
      ),
    [orgId, ownerUid, range, closedKey],
  );

  const closedNow = closed.key === closedKey ? closed : NOTHING;
  const closedDeals = useMemo(() => (closedNow.deals ? closedIn(closedNow.deals, month, timeZone) : null), [closedNow.deals, month, timeZone]);
  return { open: open.deals, closed: closedDeals, error: open.error || closedNow.error };
}

export function useDeal(orgId: string | null, id: string | null) {
  const key = `${orgId}:${id}`;
  const [state, setState] = useState<{ key: string; deal: Deal | null; error: boolean }>({ key: '', deal: null, error: false });

  useEffect(() => {
    if (!orgId || !id) return undefined;
    return listenToDeal(
      orgId,
      id,
      (deal) => setState({ key, deal, error: false }),
      () => setState({ key, deal: null, error: true }),
    );
  }, [orgId, id, key]);

  const current = state.key === key;
  return { deal: current ? state.deal : undefined, error: current && state.error };
}
