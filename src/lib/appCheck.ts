import type { FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';

export function startAppCheck(app: FirebaseApp, siteKey = process.env.EXPO_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY): boolean {
  const key = (siteKey ?? '').trim();
  if (key === '') return false;
  try {
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(key), isTokenAutoRefreshEnabled: true });
    return true;
  } catch {
    return false;
  }
}
