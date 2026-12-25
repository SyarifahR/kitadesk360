import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { loadActivityPage } from './api';
import {
  historyFrom,
  historySources,
  inUnsortedEntries,
  nextToLoad,
  passedStart,
  visibleHistory,
  type Activity,
  type HistoryFilters,
  type HistoryScope,
  type HistoryStream,
} from './logic';

const MAX_ROUNDS = 4;

type Options = {
  orgId: string | null;
  uid: string | null;
  scope: HistoryScope;
  seesAll: boolean;
  filters: HistoryFilters;
  timeZone: string;
};

type Loaded = { streams: HistoryStream[]; error: boolean };

const NOTHING: Loaded = { streams: [], error: false };

export function useHistory({ orgId, uid, scope, seesAll, filters, timeZone }: Options) {
  const { person, type, when } = filters;
  const [reload, setReload] = useState(0);
  const key = [orgId, uid, scope, seesAll, person, type, when, reload].join('|');
  const [state, setState] = useState<Record<string, Loaded>>({});
  const [loadingMore, setLoadingMore] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const from = historyFrom(when, openedAt, timeZone);
  const liveKey = useRef('');
  const current = key in state;
  const { streams: loaded, error } = state[key] ?? NOTHING;

  const advance = useCallback(
    async (start: HistoryStream[]): Promise<HistoryStream[]> => {
      if (!orgId || !uid) return start;
      const count = (list: HistoryStream[]) => visibleHistory(list, scope, uid, { person, type, when }, from).length;
      const before = count(start);
      let streams = start;
      for (let round = 0; round < MAX_ROUNDS; round += 1) {
        const targets = nextToLoad(streams);
        if (targets.length === 0) break;
        const pages = await Promise.all(
          targets.map((i) => loadActivityPage(orgId, streams[i].source, { person, type }, streams[i].lastId)),
        );
        streams = streams.map((s, i) => {
          const page = pages[targets.indexOf(i)];
          if (!page) return s;
          return { ...s, list: [...s.list, ...page.list], lastId: page.lastId, done: page.done || passedStart(page.lastId, from) };
        });
        if (count(streams) > before && !inUnsortedEntries(streams)) break;
      }
      return streams;
    },
    [orgId, uid, scope, person, type, when, from],
  );

  useEffect(() => {
    if (!orgId || !uid) return undefined;
    liveKey.current = key;
    if (current) return undefined;
    const empty = historySources(scope, uid, seesAll).map((source) => ({ source, list: [], lastId: null, done: false }));
    advance(empty)
      .then((streams) => {
        setState((all) => ({ ...all, [key]: { streams, error: false } }));
      })
      .catch(() => {
        if (liveKey.current === key) setState((all) => ({ ...all, [key]: { streams: [], error: true } }));
      });
    return () => {
      liveKey.current = '';
    };
  }, [key, current, orgId, uid, scope, seesAll, advance]);

  const entries = useMemo<Activity[] | null>(
    () => (uid && loaded.length > 0 ? visibleHistory(loaded, scope, uid, { person, type, when }, from) : null),
    [loaded, uid, scope, person, type, when, from],
  );

  const loadMore = async () => {
    if (!current || loadingMore) return;
    setLoadingMore(true);
    try {
      const streams = await advance(loaded);
      setState((all) => ({ ...all, [key]: { streams, error: false } }));
    } catch {
      setState((all) => ({ ...all, [key]: { streams: loaded, error: true } }));
    } finally {
      setLoadingMore(false);
    }
  };

  return {
    entries,
    error,
    hasMore: loaded.some((s) => !s.done),
    loadingMore,
    loadMore,
    refresh: () => setReload((n) => n + 1),
  };
}
