import type { PermissionInfo, ReminderPlatform } from './notifications.types';

const unsupported: PermissionInfo = { status: 'unsupported', canAskAgain: false };

export const reminderPlatform: ReminderPlatform = {
  delivery: 'banner',
  batteryHint: false,
  getPermission: async () => unsupported,
  requestPermission: async () => unsupported,
  sync: async () => undefined,
  clear: async () => undefined,
  sendTest: async () => undefined,
  getExactAlarms: async () => 'unsupported',
  requestExactAlarms: async () => 'unsupported',
  subscribeToOpens: () => () => undefined,
};
