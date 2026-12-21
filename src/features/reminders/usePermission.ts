import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

import { useReminders } from '@/store/reminders';

import { reminderPlatform } from './notifications';

export function useReminderPermission() {
  const permission = useReminders((s) => s.permission);
  const setPermission = useReminders((s) => s.setPermission);

  useEffect(() => {
    const refresh = () => {
      reminderPlatform
        .getPermission()
        .then(setPermission)
        .catch(() => setPermission({ status: 'unsupported', canAskAgain: false }));
    };
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [setPermission]);

  const request = useCallback(async () => {
    const result = await reminderPlatform.requestPermission();
    setPermission(result);
    return result;
  }, [setPermission]);

  return { permission, request };
}
