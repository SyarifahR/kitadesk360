import { collection, doc, limit, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, type Unsubscribe } from 'firebase/firestore';

import { KPI_TARGETS, ORGS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';
import { listenToList } from '@/lib/listenToList';

import type { Numbers, Targets } from './logic';
import { parseTargets, TARGET_SCHEMA_VERSION, targetId } from './model';

const LIST_LIMIT = 200;

function targetsRef(orgId: string) {
  return collection(getFirebase().db, ORGS, orgId, KPI_TARGETS);
}

export function listenToTargets(
  orgId: string,
  month: string,
  onlyUid: string | null,
  onChange: (targets: Targets[]) => void,
  onError: () => void,
): Unsubscribe {
  if (onlyUid) {
    return onSnapshot(
      doc(targetsRef(orgId), targetId(onlyUid, month)),
      (snap) => {
        const found = parseTargets(snap.data());
        onChange(found ? [found] : []);
      },
      onError,
    );
  }
  return listenToList(
    query(targetsRef(orgId), where('month', '==', month), limit(LIST_LIMIT)),
    (snap) => onChange(snap.docs.map((d) => parseTargets(d.data())).filter((t): t is Targets => t !== null)),
    onError,
  );
}

type Where = { orgId: string; uid: string; month: string; exists: boolean; by: string };

async function save({ orgId, uid, month, exists, by }: Where, change: Partial<Pick<Targets, 'targets' | 'proposal'>>): Promise<void> {
  const ref = doc(targetsRef(orgId), targetId(uid, month));
  const stamp = { updatedBy: by, updatedAt: serverTimestamp() };
  if (exists) await updateDoc(ref, { ...change, ...stamp });
  else await setDoc(ref, { uid, month, targets: null, proposal: null, ...change, ...stamp, schemaVersion: TARGET_SCHEMA_VERSION });
}

export async function setTargets(where: Where, targets: Numbers): Promise<void> {
  await save(where, { targets, proposal: null });
}

export async function setProposal(where: Where, proposal: Numbers | null): Promise<void> {
  await save(where, { proposal });
}
