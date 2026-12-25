import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect } from 'react';

import { USERS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';
import { useNotice } from '@/store/notice';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';

import { resolveGate } from './logic';
import { parseUserProfile } from './profile';

export function useSessionListener() {
  const retryCount = useSession((s) => s.retryCount);

  useEffect(() => {
    const { auth, db } = getFirebase();
    const store = useSession.getState();
    let stopProfile: (() => void) | null = null;

    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopProfile?.();
      stopProfile = null;
      if ((user?.uid ?? null) !== (useSession.getState().user?.uid ?? null)) {
        usePendingDelete.getState().reset();
        useNotice.getState().clear();
      }

      if (!user) {
        store.setSignedOut();
        return;
      }

      store.setUser({ uid: user.uid, email: user.email, emailVerified: user.emailVerified });
      stopProfile = onSnapshot(
        doc(db, USERS, user.uid),
        { includeMetadataChanges: true },
        (snap) => {
          if (!snap.exists()) {
            if (!snap.metadata.fromCache) store.setProfile(null, 'missing');
            return;
          }
          const profile = parseUserProfile(user.uid, snap.data());
          store.setProfile(profile, profile ? 'ready' : 'error');
        },
        () => store.setProfile(null, 'error'),
      );
    });

    return () => {
      stopAuth();
      stopProfile?.();
    };
  }, [retryCount]);
}

export function useGate() {
  return useSession((s) =>
    resolveGate({
      authStatus: s.authStatus,
      profileStatus: s.profileStatus,
      orgId: s.profile?.orgId,
      pendingOrgId: s.profile?.pendingOrgId,
      signingUp: s.signingUp,
      orgStatus: s.orgStatus,
      loadedOrgId: s.loadedOrgId,
    }),
  );
}
