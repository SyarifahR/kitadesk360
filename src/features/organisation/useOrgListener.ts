import { doc } from 'firebase/firestore';
import { useEffect } from 'react';

import { MEMBERS, ORGS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';
import { listenToDoc } from '@/lib/listenToDoc';
import { useSession } from '@/store/session';

import { parseMember, parseOrganisation } from './model';

export function useOrgListener() {
  const uid = useSession((s) => s.user?.uid ?? null);
  const orgId = useSession((s) => s.profile?.orgId ?? null);
  const retryCount = useSession((s) => s.retryCount);

  useEffect(() => {
    const store = useSession.getState();
    store.setOrgLoading(uid && orgId ? orgId : null);
    if (!uid || !orgId) return;

    const { db } = getFirebase();
    let stopOrg: (() => void) | null = null;
    const fail = () => useSession.getState().setOrgState({ orgStatus: 'error' });

    const stopMember = listenToDoc(
      doc(db, ORGS, orgId, MEMBERS, uid),
      (snap) => {
        if (!snap.exists()) {
          stopOrg?.();
          stopOrg = null;
          useSession.getState().setOrgState({ orgStatus: 'removed', org: null, member: null });
          return;
        }
        const member = parseMember(uid, snap.data());
        if (!member) return fail();
        const current = useSession.getState();
        current.setOrgState({ member, orgStatus: current.org ? 'ready' : 'loading' });
        if (stopOrg) return;
        stopOrg = listenToDoc(
          doc(db, ORGS, orgId),
          (orgSnap) => {
            const org = orgSnap.exists() ? parseOrganisation(orgId, orgSnap.data()) : null;
            if (!org) return fail();
            useSession.getState().setOrgState({ org, orgStatus: 'ready' });
          },
          fail,
        );
      },
      fail,
    );

    return () => {
      stopMember();
      stopOrg?.();
    };
  }, [uid, orgId, retryCount]);
}
