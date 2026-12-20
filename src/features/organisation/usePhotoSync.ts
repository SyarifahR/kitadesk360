import { useEffect, useRef } from 'react';

import { syncMemberPhoto } from '@/features/auth/api';
import { useSession } from '@/store/session';

export function usePhotoSync() {
  const uid = useSession((s) => s.user?.uid ?? null);
  const orgId = useSession((s) => (s.orgStatus === 'ready' ? s.org?.id ?? null : null));
  const profilePhoto = useSession((s) => s.profile?.photo ?? null);
  const memberPhoto = useSession((s) => (s.member ? s.member.photo : undefined));
  const lastTried = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!uid || !orgId || memberPhoto === undefined || memberPhoto === profilePhoto) return;
    const key = `${orgId}:${profilePhoto ?? ''}`;
    if (lastTried.current === key) return;
    lastTried.current = key;
    syncMemberPhoto(orgId, uid, profilePhoto).catch(() => undefined);
  }, [uid, orgId, profilePhoto, memberPhoto]);
}
