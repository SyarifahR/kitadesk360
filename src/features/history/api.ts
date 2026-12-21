import {
  collection,
  documentId,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  type QueryConstraint,
  type Unsubscribe,
} from 'firebase/firestore';

import { ACTIVITY, ORGS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';

import type { Activity, HistoryFilters, HistorySource } from './logic';
import { parseActivity } from './model';

const ACTIVITY_LIMIT = 20;
export const HISTORY_PAGE = 30;

export function listenToActivity(
  orgId: string,
  forUid: string | null,
  onChange: (list: Activity[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const who = forUid ? where('viewerUids', 'array-contains', forUid) : where('visibility', '==', 'team');
  return onSnapshot(
    query(collection(getFirebase().db, ORGS, orgId, ACTIVITY), who, limit(ACTIVITY_LIMIT)),
    (snap) => onChange(snap.docs.map((d) => parseActivity(d.id, d.data())).filter((a): a is Activity => a !== null)),
    onError,
  );
}

export async function loadActivityPage(
  orgId: string,
  source: HistorySource,
  filters: Pick<HistoryFilters, 'person' | 'type'>,
  afterId: string | null,
): Promise<{ list: Activity[]; lastId: string | null; done: boolean }> {
  const parts: QueryConstraint[] = [
    'viewer' in source ? where('viewerUids', 'array-contains', source.viewer) : where('visibility', '==', source.visibility),
  ];
  if (filters.person !== 'all') parts.push(where('actorUid', '==', filters.person));
  if (filters.type !== 'all') parts.push(where('itemType', '==', filters.type));
  parts.push(orderBy(documentId()));
  if (afterId) parts.push(startAfter(afterId));
  const snap = await getDocsFromServer(query(collection(getFirebase().db, ORGS, orgId, ACTIVITY), ...parts, limit(HISTORY_PAGE)));
  return {
    list: snap.docs.map((d) => parseActivity(d.id, d.data())).filter((a): a is Activity => a !== null),
    lastId: snap.docs.at(-1)?.id ?? afterId,
    done: snap.docs.length < HISTORY_PAGE,
  };
}
