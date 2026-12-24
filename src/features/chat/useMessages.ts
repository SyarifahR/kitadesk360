import { useEffect, useRef, useState } from 'react';

import { listenToMessages, loadOlderMessages } from './api';
import { addOlder, mergeMessages, type ChatMessage } from './logic';

type State = { key: string; messages: ChatMessage[] | null; more: boolean; error: boolean };

export function useMessages(orgId: string, channelId: string) {
  const key = `${orgId}:${channelId}`;
  const fresh: State = { key, messages: null, more: false, error: false };
  const [stored, setState] = useState<State>(fresh);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const busy = useRef(false);
  const state = stored.key === key ? stored : fresh;

  useEffect(
    () =>
      listenToMessages(
        orgId,
        channelId,
        (live, full) =>
          setState((before) => {
            const same = before.key === key && before.messages !== null;
            const messages = mergeMessages(same ? (before.messages ?? []) : [], live);
            const reset = !same || messages.length === live.length;
            return { key, messages, more: reset ? full : before.more, error: false };
          }),
        () => setState((before) => ({ ...(before.key === key ? before : { messages: null, more: false }), key, error: true })),
      ),
    [orgId, channelId, key],
  );

  const loadOlder = async () => {
    const oldest = state.messages?.at(-1)?.createdAt;
    if (busy.current || !state.more || oldest == null) return;
    busy.current = true;
    setLoadingOlder(true);
    try {
      const older = await loadOlderMessages(orgId, channelId, oldest);
      setState((before) => (before.key === key ? { ...before, messages: addOlder(before.messages ?? [], older.messages), more: older.more } : before));
    } catch {
      setState((before) => (before.key === key ? { ...before, error: true } : before));
    } finally {
      busy.current = false;
      setLoadingOlder(false);
    }
  };

  return { messages: state.messages, more: state.more, error: state.error, loadingOlder, loadOlder };
}
