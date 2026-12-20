import { router } from 'expo-router';

export function backToStart() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/start');
  }
}
