import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updatePassword,
} from 'firebase/auth';
import { doc, runTransaction, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';

import { forgetThisPhone } from '@/features/notifications/api';
import { MEMBERS, ORGS, USERNAMES, USERS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';
import { usePendingDelete } from '@/store/pendingDelete';

import { normalizeEmail, UsernameTakenError, type CleanProfile } from './logic';
import { USER_SCHEMA_VERSION, type UserProfile } from './profile';

export { USERNAMES, USERS };

function currentUserOrThrow() {
  const user = getFirebase().auth.currentUser;
  if (!user) throw new Error('Not signed in');
  return user;
}

export async function signIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(getFirebase().auth, normalizeEmail(email), password);
}

export async function createAccount(email: string, password: string): Promise<void> {
  await createUserWithEmailAndPassword(getFirebase().auth, normalizeEmail(email), password);
}

export async function createProfile(profile: CleanProfile): Promise<void> {
  const { db } = getFirebase();
  const user = currentUserOrThrow();
  const usernameRef = doc(db, USERNAMES, profile.username);
  const userRef = doc(db, USERS, user.uid);

  await runTransaction(db, async (tx) => {
    const existing = await tx.get(usernameRef);
    if (existing.exists() && existing.data().uid !== user.uid) {
      throw new UsernameTakenError();
    }
    if (!existing.exists()) {
      tx.set(usernameRef, { uid: user.uid, createdAt: serverTimestamp() });
    }
    tx.set(userRef, {
      fullName: profile.fullName,
      username: profile.username,
      email: user.email ?? '',
      jobTitle: profile.jobTitle,
      jobTitleOther: profile.jobTitleOther,
      orgId: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      schemaVersion: USER_SCHEMA_VERSION,
    });
  });
}

export async function sendVerification(): Promise<void> {
  const user = currentUserOrThrow();
  if (!user.emailVerified) await sendEmailVerification(user);
}

export async function refreshEmailVerified(): Promise<boolean> {
  const user = currentUserOrThrow();
  await reload(user);
  return getFirebase().auth.currentUser?.emailVerified ?? false;
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(getFirebase().auth, normalizeEmail(email));
}

export async function signOut(): Promise<void> {
  await usePendingDelete.getState().finish();
  await forgetThisPhone();
  await firebaseSignOut(getFirebase().auth);
}

export async function updateProfile(current: UserProfile, next: CleanProfile): Promise<void> {
  const { db } = getFirebase();
  const uid = current.uid;
  const usernameChanged = next.username !== current.username;
  const newNameRef = doc(db, USERNAMES, next.username);
  const person = {
    fullName: next.fullName,
    username: next.username,
    jobTitle: next.jobTitle,
    jobTitleOther: next.jobTitleOther,
  };

  await runTransaction(db, async (tx) => {
    if (usernameChanged) {
      const existing = await tx.get(newNameRef);
      if (existing.exists() && existing.data().uid !== uid) throw new UsernameTakenError();
      if (!existing.exists()) tx.set(newNameRef, { uid, createdAt: serverTimestamp() });
    }
    tx.update(doc(db, USERS, uid), { ...person, updatedAt: serverTimestamp() });
    if (usernameChanged) tx.delete(doc(db, USERNAMES, current.username));
    if (current.orgId) tx.update(doc(db, ORGS, current.orgId, MEMBERS, uid), person);
  });
}

export async function changePassword(currentPassword: string, nextPassword: string): Promise<void> {
  const user = currentUserOrThrow();
  if (!user.email) throw new Error('This account has no email address.');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
  await updatePassword(user, nextPassword);
}

export async function setProfilePhoto(profile: UserProfile, photo: string | null): Promise<void> {
  const { db } = getFirebase();
  const batch = writeBatch(db);
  batch.update(doc(db, USERS, profile.uid), { photo, updatedAt: serverTimestamp() });
  if (profile.orgId) batch.update(doc(db, ORGS, profile.orgId, MEMBERS, profile.uid), { photo });
  await batch.commit();
}

export async function syncMemberPhoto(orgId: string, uid: string, photo: string | null): Promise<void> {
  await updateDoc(doc(getFirebase().db, ORGS, orgId, MEMBERS, uid), { photo });
}
