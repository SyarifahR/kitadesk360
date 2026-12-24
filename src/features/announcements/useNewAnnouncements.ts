import { useAnnouncements } from '@/store/announcements';
import { useSession } from '@/store/session';

import { countNew, type Reader } from './logic';

export function useReader(): Reader {
  const uid = useSession((s) => s.user?.uid ?? '');
  const joinedAt = useSession((s) => s.member?.joinedAt);
  const readAt = useAnnouncements((s) => s.readAt);
  return { uid, readAt, joinedAt };
}

export function useNewAnnouncements(): number {
  const reader = useReader();
  const posts = useAnnouncements((s) => s.posts);
  return countNew(posts ?? [], reader);
}
