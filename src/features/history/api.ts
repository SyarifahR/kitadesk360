import { collection, limit, onSnapshot, query, where, type Unsubscribe } from 'firebase/firestore';

import { ACTIVITY, ORGS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';

import type { Activity } from './logic';
import { parseActivity } from './model';

const ACTIVITY_LIMIT = 20;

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
