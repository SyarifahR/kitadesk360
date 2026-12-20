import { getApp, getApps, initializeApp } from 'firebase/app';
import { browserLocalPersistence, getAuth, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

import { firebaseConfigStatus } from './firebaseConfig';
import type { FirebaseServices } from './firebase.types';

let services: FirebaseServices | null = null;

export function getFirebase(): FirebaseServices {
  if (services) return services;
  if (!firebaseConfigStatus.configured) {
    throw new Error('Firebase is not configured');
  }

  if (getApps().length > 0) {
    const app = getApp();
    services = { app, auth: getAuth(app), db: getFirestore(app) };
    return services;
  }

  const app = initializeApp(firebaseConfigStatus.config);
  const auth = initializeAuth(app, {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  });
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  services = { app, auth, db };
  return services;
}
