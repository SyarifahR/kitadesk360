import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentSnapshot,
  type QueryConstraint,
  type Unsubscribe,
} from 'firebase/firestore';

import { CLAIMS, ORGS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';

import type { Claim, ClaimFields, Decision } from './logic';
import { CLAIM_SCHEMA_VERSION, parseClaim } from './model';

const LIST_LIMIT = 500;

type OnClaims = (claims: Claim[]) => void;

function claimsRef(orgId: string) {
  return collection(getFirebase().db, ORGS, orgId, CLAIMS);
}

function read(snap: DocumentSnapshot): Claim | null {
  return parseClaim(snap.id, snap.data({ serverTimestamps: 'estimate' }));
}

function listen(orgId: string, parts: QueryConstraint[], onChange: OnClaims, onError: () => void): Unsubscribe {
  return onSnapshot(
    query(claimsRef(orgId), ...parts, limit(LIST_LIMIT)),
    (snap) => onChange(snap.docs.map(read).filter((c): c is Claim => c !== null)),
    onError,
  );
}

export function listenToMyClaims(orgId: string, uid: string, onChange: OnClaims, onError: () => void): Unsubscribe {
  return listen(orgId, [where('uid', '==', uid)], onChange, onError);
}

export function listenToMonthClaims(orgId: string, month: string, onChange: OnClaims, onError: () => void): Unsubscribe {
  return listen(orgId, [where('day', '>=', `${month}-01`), where('day', '<=', `${month}-31`)], onChange, onError);
}

export function listenToWaitingClaims(orgId: string, onChange: OnClaims, onError: () => void): Unsubscribe {
  return listen(orgId, [where('status', '==', 'submitted')], onChange, onError);
}

export function listenToClaim(orgId: string, id: string, onChange: (claim: Claim | null) => void, onError: () => void): Unsubscribe {
  return onSnapshot(doc(claimsRef(orgId), id), (snap) => onChange(read(snap)), onError);
}

const WAITING = { status: 'submitted', decidedBy: null, decidedAt: null, reason: null } as const;

export async function sendClaim(orgId: string, uid: string, fields: ClaimFields): Promise<string> {
  const ref = doc(claimsRef(orgId));
  await setDoc(ref, {
    ...fields,
    ...WAITING,
    uid,
    updatedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    schemaVersion: CLAIM_SCHEMA_VERSION,
  });
  return ref.id;
}

export async function changeClaim(orgId: string, id: string, uid: string, fields: ClaimFields): Promise<void> {
  await updateDoc(doc(claimsRef(orgId), id), { ...fields, ...WAITING, updatedBy: uid, updatedAt: serverTimestamp() });
}

export async function decideClaim(orgId: string, id: string, uid: string, status: Decision, reason: string | null): Promise<void> {
  await updateDoc(doc(claimsRef(orgId), id), {
    status,
    reason,
    decidedBy: uid,
    decidedAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteClaim(orgId: string, id: string): Promise<void> {
  await deleteDoc(doc(claimsRef(orgId), id));
}
