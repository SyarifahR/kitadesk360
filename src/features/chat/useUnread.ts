import { useChat } from '@/store/chat';
import { useSession } from '@/store/session';

import { directConversations, unreadOf } from './logic';

export function useTeamUnread(): number {
  const uid = useSession((s) => s.user?.uid ?? '');
  const joinedAt = useSession((s) => s.member?.joinedAt);
  return useChat((s) => (s.teamRead === undefined ? 0 : unreadOf(s.team ?? null, s.teamRead, uid, joinedAt)));
}

export function useUnreadTotal(): number {
  const uid = useSession((s) => s.user?.uid ?? '');
  const team = useTeamUnread();
  const direct = useChat((s) => directConversations(s.direct ?? [], uid).reduce((sum, c) => sum + c.unread, 0));
  return team + direct;
}
