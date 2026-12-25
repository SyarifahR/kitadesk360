import { onSnapshot, type Query, type QuerySnapshot, type Unsubscribe } from 'firebase/firestore';

const CACHE_WAIT_MS = 2500;

export function listenToList(query: Query, onChange: (snap: QuerySnapshot) => void, onError: (error: unknown) => void): Unsubscribe {
  let shown = false;
  let waiting: QuerySnapshot | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const show = (snap: QuerySnapshot) => {
    clearTimeout(timer);
    shown = true;
    waiting = null;
    onChange(snap);
  };

  const stop = onSnapshot(
    query,
    { includeMetadataChanges: true },
    (snap) => {
      if (shown) {
        if (snap.docChanges().length > 0) onChange(snap);
        return;
      }
      if (!snap.metadata.fromCache) {
        show(snap);
        return;
      }
      waiting = snap;
      timer ??= setTimeout(() => waiting && show(waiting), CACHE_WAIT_MS);
    },
    (error) => {
      clearTimeout(timer);
      waiting = null;
      onError(error);
    },
  );
  return () => {
    clearTimeout(timer);
    stop();
  };
}
