import { useEffect } from 'react';

import type { Gate } from '@/features/auth/logic';
import { useReminders } from '@/store/reminders';

import { reminderPlatform } from './notifications';

const LEFT: readonly Gate[] = ['signedOut', 'needsOrg', 'waiting', 'removed'];

export function useClearRemindersOnLeave(gate: Gate) {
  const left = LEFT.includes(gate);
  const setReminders = useReminders((s) => s.setReminders);

  useEffect(() => {
    if (!left) return;
    setReminders(null);
    reminderPlatform.clear().catch(() => undefined);
  }, [left, setReminders]);
}
