import { onSnapshot, type DocumentReference, type DocumentSnapshot, type Unsubscribe } from 'firebase/firestore';

export function listenToDoc(
  ref: DocumentReference,
  onChange: (snap: DocumentSnapshot) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  let last: string | undefined;
  return onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.exists() && snap.metadata.fromCache) return;
      const current = snap.exists() ? JSON.stringify(snap.data()) : 'missing';
      if (current === last) return;
      last = current;
      onChange(snap);
    },
    onError,
  );
}
