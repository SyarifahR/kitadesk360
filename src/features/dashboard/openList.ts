import { router } from 'expo-router';

import type { WhenFilter } from '@/features/items/filters';

export function openList(pathname: '/items' | '/team', when: WhenFilter) {
  router.navigate({ pathname, params: { when, at: String(Date.now()) } });
}
