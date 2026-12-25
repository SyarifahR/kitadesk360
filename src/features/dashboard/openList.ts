import { router } from 'expo-router';

import type { Scope } from '@/features/items/taskList';
import type { WhenFilter } from '@/features/items/filters';

export function openList(scope: Scope, when: WhenFilter) {
  router.navigate({ pathname: '/items', params: { scope, when, at: String(Date.now()) } });
}
