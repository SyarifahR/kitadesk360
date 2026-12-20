import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { getFirestore, initializeFirestore, memoryLocalCache } from 'firebase/firestore';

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
    persistence: getReactNativePersistence({
      getItem: (key) => AsyncStorage.getItem(key),
      setItem: (key, value) => AsyncStorage.setItem(key, value),
      removeItem: (key) => AsyncStorage.removeItem(key),
    }),
  });
  const db = initializeFirestore(app, { localCache: memoryLocalCache() });
  services = { app, auth, db };
  return services;
}
