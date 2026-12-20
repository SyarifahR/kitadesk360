import { checkFirebaseConfig, firebaseEnvKeys, type FirebaseEnv } from '../firebaseConfig';

const complete: FirebaseEnv = {
  EXPO_PUBLIC_FIREBASE_API_KEY: 'key',
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'example',
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: 'example.appspot.com',
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '123',
  EXPO_PUBLIC_FIREBASE_APP_ID: '1:123:web:abc',
};

describe('checkFirebaseConfig', () => {
  it('reports every key as missing when nothing is set', () => {
    const status = checkFirebaseConfig({});
    expect(status.configured).toBe(false);
    expect(status.missing).toEqual([...firebaseEnvKeys]);
  });

  it('treats blank and whitespace values as missing', () => {
    const status = checkFirebaseConfig({ ...complete, EXPO_PUBLIC_FIREBASE_APP_ID: '   ', EXPO_PUBLIC_FIREBASE_API_KEY: '' });
    expect(status.missing).toEqual(['EXPO_PUBLIC_FIREBASE_API_KEY', 'EXPO_PUBLIC_FIREBASE_APP_ID']);
  });

  it('builds the web config when everything is set', () => {
    const status = checkFirebaseConfig({ ...complete, EXPO_PUBLIC_FIREBASE_PROJECT_ID: ' example ' });
    expect(status.configured).toBe(true);
    expect(status.config).toEqual({
      apiKey: 'key',
      authDomain: 'example.firebaseapp.com',
      projectId: 'example',
      storageBucket: 'example.appspot.com',
      messagingSenderId: '123',
      appId: '1:123:web:abc',
    });
  });
});
