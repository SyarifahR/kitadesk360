import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';

import { getFirebase } from '@/lib/firebase';

import { normalizeEmail, UsernameTakenError, type CleanProfile } from './logic';
import { USER_SCHEMA_VERSION } from './profile';

export const USERS = 'kitadesk_users';
export const USERNAMES = 'kitadesk_usernames';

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
  await firebaseSignOut(getFirebase().auth);
}
