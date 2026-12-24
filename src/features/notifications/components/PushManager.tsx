import { useEffect } from 'react';

import { isDemoAccount } from '@/config/demo';
import { isFeatureEnabled } from '@/config/features';
import { useReminderPermission } from '@/features/reminders/usePermission';
import { usePush } from '@/store/push';
import { remindersLoaded, useReminders } from '@/store/reminders';
import { useSession } from '@/store/session';

import { addMyDevice } from '../api';
import { pushDevice } from '../device';

export function PushManager() {
  const orgId = useSession((s) => s.org?.id ?? null);
  const uid = useSession((s) => s.user?.uid ?? null);
  const demo = useSession((s) => isDemoAccount(s.user?.email));
  const { permission, request } = useReminderPermission();
  const status = permission?.status ?? null;
  const active = isFeatureEnabled('pushNotifications') && pushDevice.receives && !demo && !!orgId && !!uid;
  const askable = active && status === 'undetermined' && permission?.canAskAgain === true;

  useEffect(() => {
    if (!askable) return undefined;
    let current = true;
    remindersLoaded()
      .then(() => {
        if (!current || useReminders.getState().asked) return undefined;
        useReminders.getState().markAsked();
        return request();
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [askable, request]);

  useEffect(() => {
    if (!active || status !== 'granted' || !orgId || !uid) return undefined;
    let current = true;
    (async () => {
      const result = await pushDevice.getToken();
      if (!current) return;
      if (result.status === 'ready') {
        await addMyDevice(orgId, uid, result.token);
        if (!current) return;
        usePush.getState().setRegistered({ orgId, uid, token: result.token });
      }
      usePush.getState().setDevice(result.status);
    })().catch(() => {
      if (current) usePush.getState().setDevice('unavailable');
    });
    return () => {
      current = false;
    };
  }, [active, status, orgId, uid]);

  return null;
}
