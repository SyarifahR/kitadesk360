import { getRandomBytes } from 'expo-crypto';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  updateDoc,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';

import type { UserProfile } from '@/features/auth/profile';
import { JOIN_CODES, JOIN_REQUESTS, MEMBERS, ORGS, USERS } from '@/lib/collections';
import { changedFields } from '@/lib/changes';
import { getFirebase } from '@/lib/firebase';
import { listenToDoc } from '@/lib/listenToDoc';
import { listenToList } from '@/lib/listenToList';

import {
  generateJoinCode,
  JoinCodeNotFoundError,
  normalizeJoinCode,
  normalizeOrgName,
  ORG_DEFAULTS,
} from './logic';
import {
  ORG_SCHEMA_VERSION,
  parseJoinRequest,
  parseMember,
  type JoinRequest,
  type Member,
  type Organisation,
} from './model';

const CODE_ATTEMPTS = 5;
const MEMBER_LIMIT = 200;
const REQUEST_LIMIT = 50;

function person(profile: Pick<UserProfile, 'fullName' | 'username' | 'jobTitle' | 'jobTitleOther'>) {
  return {
    fullName: profile.fullName,
    username: profile.username,
    jobTitle: profile.jobTitle,
    jobTitleOther: profile.jobTitleOther,
  };
}

function newCode() {
  return generateJoinCode((count) => getRandomBytes(count));
}

export async function createOrganisation(name: string, profile: UserProfile): Promise<string> {
  const { db } = getFirebase();
  const orgName = normalizeOrgName(name);

  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt += 1) {
    const orgRef = doc(collection(db, ORGS));
    const code = newCode();
    const codeRef = doc(db, JOIN_CODES, code);

    const created = await runTransaction(db, async (tx) => {
      if ((await tx.get(codeRef)).exists()) return false;
      tx.set(orgRef, {
        name: orgName,
        ownerUid: profile.uid,
        joinCode: code,
        timeZone: ORG_DEFAULTS.timeZone,
        currency: ORG_DEFAULTS.currency,
        workingHours: { ...ORG_DEFAULTS.workingHours, days: [...ORG_DEFAULTS.workingHours.days] },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        schemaVersion: ORG_SCHEMA_VERSION,
      });
      tx.set(codeRef, { orgId: orgRef.id, orgName, createdAt: serverTimestamp(), schemaVersion: ORG_SCHEMA_VERSION });
      tx.set(doc(orgRef, MEMBERS, profile.uid), {
        ...person(profile),
        ...(profile.photo ? { photo: profile.photo } : {}),
        permission: 'owner',
        joinedAt: serverTimestamp(),
        schemaVersion: ORG_SCHEMA_VERSION,
      });
      tx.update(doc(db, USERS, profile.uid), { orgId: orgRef.id, pendingOrgId: null, updatedAt: serverTimestamp() });
      return true;
    });

    if (created) return orgRef.id;
  }
  throw new Error('Could not create a unique join code. Please try again.');
}

export async function regenerateJoinCode(orgId: string, oldCode: string, orgName: string): Promise<string> {
  const { db } = getFirebase();
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt += 1) {
    const code = newCode();
    const codeRef = doc(db, JOIN_CODES, code);
    const done = await runTransaction(db, async (tx) => {
      if ((await tx.get(codeRef)).exists()) return false;
      tx.set(codeRef, { orgId, orgName, createdAt: serverTimestamp(), schemaVersion: ORG_SCHEMA_VERSION });
      tx.update(doc(db, ORGS, orgId), { joinCode: code, updatedAt: serverTimestamp() });
      tx.delete(doc(db, JOIN_CODES, oldCode));
      return true;
    });
    if (done) return code;
  }
  throw new Error('Could not create a unique join code. Please try again.');
}

export type FoundOrg = { code: string; orgId: string; orgName: string };

export async function findOrgByCode(input: string): Promise<FoundOrg> {
  const code = normalizeJoinCode(input);
  const snap = await getDoc(doc(getFirebase().db, JOIN_CODES, code));
  const data = snap.data();
  if (!snap.exists() || typeof data?.orgId !== 'string') throw new JoinCodeNotFoundError();
  return { code, orgId: data.orgId, orgName: typeof data.orgName === 'string' ? data.orgName : 'this team' };
}

export async function sendJoinRequest(found: FoundOrg, profile: UserProfile): Promise<void> {
  await findOrgByCode(found.code);
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.set(doc(db, ORGS, found.orgId, JOIN_REQUESTS, profile.uid), {
    ...person(profile),
    code: found.code,
    orgName: found.orgName,
    status: 'pending',
    decidedBy: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    schemaVersion: ORG_SCHEMA_VERSION,
  });
  batch.update(doc(db, USERS, profile.uid), { pendingOrgId: found.orgId, updatedAt: serverTimestamp() });
  await batch.commit();
}

export async function cancelJoinRequest(orgId: string, uid: string): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.delete(doc(db, ORGS, orgId, JOIN_REQUESTS, uid));
  batch.update(doc(db, USERS, uid), { pendingOrgId: null, updatedAt: serverTimestamp() });
  await batch.commit();
}

export async function finishJoining(orgId: string, uid: string): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.update(doc(db, USERS, uid), { orgId, pendingOrgId: null, updatedAt: serverTimestamp() });
  await batch.commit();
}

export async function leaveEndedMembership(uid: string): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.update(doc(db, USERS, uid), { orgId: null, pendingOrgId: null, updatedAt: serverTimestamp() });
  await batch.commit();
}

export async function approveJoinRequest(orgId: string, request: JoinRequest, approverUid: string): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.set(doc(db, ORGS, orgId, MEMBERS, request.uid), {
    ...person(request),
    permission: 'member',
    joinedAt: serverTimestamp(),
    schemaVersion: ORG_SCHEMA_VERSION,
  });
  batch.update(doc(db, ORGS, orgId, JOIN_REQUESTS, request.uid), {
    status: 'approved',
    decidedBy: approverUid,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function rejectJoinRequest(orgId: string, requestUid: string, approverUid: string): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.update(doc(db, ORGS, orgId, JOIN_REQUESTS, requestUid), {
    status: 'rejected',
    decidedBy: approverUid,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

type Unsubscribe = () => void;

export function listenToMyJoinRequest(
  orgId: string,
  uid: string,
  onChange: (request: JoinRequest | null, fromCache: boolean) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return listenToDoc(
    doc(getFirebase().db, ORGS, orgId, JOIN_REQUESTS, uid),
    (snap) => onChange(snap.exists() ? parseJoinRequest(uid, snap.data()) : null, snap.metadata.fromCache),
    onError,
  );
}

export function listenToPendingRequests(
  orgId: string,
  onChange: (requests: JoinRequest[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const q = query(
    collection(getFirebase().db, ORGS, orgId, JOIN_REQUESTS),
    where('status', '==', 'pending'),
    limit(REQUEST_LIMIT),
  );
  return onSnapshot(
    q,
    (snap) =>
      onChange(
        snap.docs
          .map((d) => parseJoinRequest(d.id, d.data()))
          .filter((r): r is JoinRequest => r !== null),
      ),
    onError,
  );
}

export function listenToMembers(
  orgId: string,
  onChange: (members: Member[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return listenToList(
    query(collection(getFirebase().db, ORGS, orgId, MEMBERS), limit(MEMBER_LIMIT)),
    (snap) =>
      onChange(snap.docs.map((d) => parseMember(d.id, d.data())).filter((m): m is Member => m !== null)),
    onError,
  );
}

export type OrganisationSettings = Pick<Organisation, 'name' | 'timeZone' | 'currency' | 'workingHours' | 'salesVisibility' | 'commissionRate' | 'leaderboard'>;

function settingsOf({ name, timeZone, currency, workingHours, salesVisibility, commissionRate, leaderboard }: OrganisationSettings): OrganisationSettings {
  const { start, end, days } = workingHours;
  return { name, timeZone, currency, workingHours: { start, end, days: [...days] }, salesVisibility, commissionRate, leaderboard };
}

export async function updateOrganisation(org: Organisation, settings: OrganisationSettings): Promise<void> {
  const { db } = getFirebase();
  const name = normalizeOrgName(settings.name);
  const changed = changedFields(settingsOf(org), { ...settingsOf(settings), name });
  if (Object.keys(changed).length === 0) return;
  const batch = writeBatch(db);
  batch.update(doc(db, ORGS, org.id), { ...changed, updatedAt: serverTimestamp() });
  if (name !== org.name) {
    batch.update(doc(db, JOIN_CODES, org.joinCode), { orgName: name });
  }
  await batch.commit();
}

export async function changeMemberRole(orgId: string, uid: string, permission: 'manager' | 'member'): Promise<void> {
  await updateDoc(doc(getFirebase().db, ORGS, orgId, MEMBERS, uid), { permission });
}

export async function removeMember(orgId: string, uid: string): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.delete(doc(db, ORGS, orgId, MEMBERS, uid));
  batch.delete(doc(db, ORGS, orgId, JOIN_REQUESTS, uid));
  await batch.commit();
}
