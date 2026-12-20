import { router } from 'expo-router';

export function backToSignIn() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/sign-in');
  }
}
