import { useEffect } from 'react';

import { isFeatureEnabled } from '@/config/features';
import { useAnnouncements } from '@/store/announcements';
import { useSession } from '@/store/session';

import { listenToAnnouncementRead, listenToAnnouncements } from '../api';
import { PAGE_SIZE } from '../logic';

export function AnnouncementManager() {
  const orgId = useSession((s) => s.org?.id ?? null);
  const uid = useSession((s) => s.user?.uid ?? null);

  useEffect(() => {
    if (!orgId || !uid || !isFeatureEnabled('announcements')) return undefined;
    const { update, clear } = useAnnouncements.getState();
    const stops = [
      listenToAnnouncements(orgId, PAGE_SIZE, (posts) => update({ posts }), () => undefined),
      listenToAnnouncementRead(orgId, uid, (readAt) => update({ readAt }), () => undefined),
    ];
    return () => {
      stops.forEach((stop) => stop());
      clear();
    };
  }, [orgId, uid]);

  return null;
}
