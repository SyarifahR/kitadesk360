import { useEffect, useMemo, useState } from 'react';

import { isFeatureEnabled } from '@/config/features';
import { leads } from '@/features/sales/visibility';
import { useSession } from '@/store/session';

import { listenToClaim, listenToMonthClaims, listenToMyClaims, listenToWaitingClaims } from './api';
import { canDecide, oldestFirst, type Claim } from './logic';

type Loaded = { key: string; claims: Claim[] | null; error: boolean };
const NOTHING: Loaded = { key: '', claims: null, error: false };
const NO_CLAIMS: Claim[] = [];

export function useMyClaims(orgId: string, uid: string) {
  const key = `${orgId}:${uid}`;
  const [state, setState] = useState<Loaded>(NOTHING);
  useEffect(
    () =>
      listenToMyClaims(
        orgId,
        uid,
        (claims) => setState({ key, claims, error: false }),
        () => setState({ key, claims: null, error: true }),
      ),
    [orgId, uid, key],
  );
  return state.key === key ? state : NOTHING;
}

export function useMonthClaims(orgId: string, month: string, enabled: boolean) {
  const key = `${orgId}:${month}:${enabled}`;
  const [state, setState] = useState<Loaded>(NOTHING);
  useEffect(() => {
    if (!enabled) return undefined;
    return listenToMonthClaims(
      orgId,
      month,
      (claims) => setState({ key, claims, error: false }),
      () => setState({ key, claims: null, error: true }),
    );
  }, [orgId, month, enabled, key]);
  return state.key === key ? state : NOTHING;
}

export function useWaitingClaims(): Claim[] {
  const orgId = useSession((s) => s.org?.id ?? null);
  const uid = useSession((s) => s.user?.uid ?? null);
  const permission = useSession((s) => s.member?.permission ?? null);
  const enabled = isFeatureEnabled('claims') && leads(permission);
  const key = `${orgId}:${uid}:${enabled}`;
  const [state, setState] = useState<Loaded>(NOTHING);
  useEffect(() => {
    if (!orgId || !uid || !enabled) return undefined;
    return listenToWaitingClaims(
      orgId,
      (claims) => setState({ key, claims, error: false }),
      () => setState({ key, claims: null, error: true }),
    );
  }, [orgId, uid, enabled, key]);
  const claims = state.key === key ? state.claims : null;
  return useMemo(() => (claims && uid ? oldestFirst(claims.filter((c) => canDecide(c, uid, permission))) : NO_CLAIMS), [claims, uid, permission]);
}

export function useClaim(orgId: string | null, id: string | null) {
  const key = `${orgId}:${id}`;
  const [state, setState] = useState<{ key: string; claim: Claim | null; error: boolean }>({ key: '', claim: null, error: false });
  useEffect(() => {
    if (!orgId || !id) return undefined;
    return listenToClaim(
      orgId,
      id,
      (claim) => setState({ key, claim, error: false }),
      () => setState({ key, claim: null, error: true }),
    );
  }, [orgId, id, key]);
  const current = state.key === key;
  return { claim: current ? state.claim : undefined, error: current && state.error };
}
