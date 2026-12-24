import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import { getExpoPushTokenAsync } from 'expo-notifications';

import { ensureNotificationSetup } from '@/features/reminders/notifications';

import { PUSH_URL, type PushDevice } from './device.types';
import { isPushToken } from './logic';

export const pushDevice: PushDevice = {
  receives: true,

  async getToken() {
    if (isRunningInExpoGo()) return { status: 'expoGo' };
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (typeof projectId !== 'string') return { status: 'unavailable' };
    try {
      await ensureNotificationSetup();
      const { data } = await getExpoPushTokenAsync({ projectId });
      return isPushToken(data) ? { status: 'ready', token: data } : { status: 'unavailable' };
    } catch {
      return { status: 'unavailable' };
    }
  },

  async post(body) {
    await fetch(PUSH_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body,
    });
  },
};
