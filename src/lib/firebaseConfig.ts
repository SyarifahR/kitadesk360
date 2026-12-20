export const firebaseEnvKeys = [
  'EXPO_PUBLIC_FIREBASE_API_KEY',
  'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET',
  'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  'EXPO_PUBLIC_FIREBASE_APP_ID',
] as const;

export type FirebaseEnvKey = (typeof firebaseEnvKeys)[number];

export const firebaseEnvLabels: Record<FirebaseEnvKey, string> = {
  EXPO_PUBLIC_FIREBASE_API_KEY: 'API key',
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'Auth domain',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'Project ID',
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: 'Storage bucket',
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: 'Messaging sender ID',
  EXPO_PUBLIC_FIREBASE_APP_ID: 'App ID',
};
export type FirebaseEnv = Partial<Record<FirebaseEnvKey, string | undefined>>;

export type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
};

export type FirebaseConfigStatus =
  | { configured: true; config: FirebaseWebConfig; missing: [] }
  | { configured: false; config: null; missing: FirebaseEnvKey[] };

export function checkFirebaseConfig(env: FirebaseEnv): FirebaseConfigStatus {
  const value = (key: FirebaseEnvKey) => (env[key] ?? '').trim();
  const missing = firebaseEnvKeys.filter((key) => value(key) === '');

  if (missing.length > 0) {
    return { configured: false, config: null, missing };
  }

  return {
    configured: true,
    missing: [],
    config: {
      apiKey: value('EXPO_PUBLIC_FIREBASE_API_KEY'),
      authDomain: value('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN'),
      projectId: value('EXPO_PUBLIC_FIREBASE_PROJECT_ID'),
      storageBucket: value('EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET'),
      messagingSenderId: value('EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'),
      appId: value('EXPO_PUBLIC_FIREBASE_APP_ID'),
    },
  };
}

export function readFirebaseEnv(): FirebaseEnv {
  return {
    EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };
}

export const firebaseConfigStatus = checkFirebaseConfig(readFirebaseEnv());
