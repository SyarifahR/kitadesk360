import { useEffect } from 'react';

import { isFeatureEnabled } from '@/config/features';
import { useChat } from '@/store/chat';
import { useSession } from '@/store/session';

import { listenToChat, startReadingTeam } from '../api';
import { joinedLater } from '../logic';

export function ChatManager() {
  const orgId = useSession((s) => s.org?.id ?? null);
  const uid = useSession((s) => s.user?.uid ?? null);
  const joinedAt = useSession((s) => s.member?.joinedAt);
  const newHere = useChat((s) => s.teamRead === null && s.team != null && joinedLater(s.team, joinedAt));

  useEffect(() => {
    if (!orgId || !uid || !isFeatureEnabled('teamChat')) return undefined;
    const { update, clear } = useChat.getState();
    const stop = listenToChat(orgId, uid, {
      onTeam: (team) => update({ team, error: false }),
      onTeamRead: (teamRead) => update({ teamRead }),
      onDirect: (direct) => update({ direct }),
      onError: () => update({ error: true }),
    });
    return () => {
      stop();
      clear();
    };
  }, [orgId, uid]);

  useEffect(() => {
    if (!newHere || !orgId || !uid) return;
    startReadingTeam(orgId, uid, useChat.getState().team?.count ?? 0).catch(() => undefined);
  }, [newHere, orgId, uid]);

  return null;
}
