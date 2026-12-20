import { useEffect, useMemo, useState } from 'react';

import { listenToMembers } from './api';
import { sortMembers } from './logic';
import type { Member } from './model';

export function useMembers(orgId: string | null) {
  const [state, setState] = useState<{ orgId: string | null; members: Member[] | null; error: boolean }>({
    orgId: null,
    members: null,
    error: false,
  });
  const current = state.orgId === orgId;
  const members = current ? state.members : null;
  const error = current && state.error;

  useEffect(() => {
    if (!orgId) return undefined;
    return listenToMembers(
      orgId,
      (list) => setState({ orgId, members: sortMembers(list), error: false }),
      () => setState({ orgId, members: null, error: true }),
    );
  }, [orgId]);

  const byUid = useMemo(() => new Map((members ?? []).map((m) => [m.uid, m])), [members]);
  return { members, byUid, error };
}
