import type { Href } from 'expo-router';

import type { Reminder } from './logic';

export type PermissionInfo = {
  status: 'granted' | 'denied' | 'undetermined' | 'unsupported';
  canAskAgain: boolean;
};

export type ExactAlarmStatus = 'granted' | 'denied' | 'unsupported';

export type ReminderPlatform = {
  delivery: 'system' | 'banner';
  batteryHint: boolean;
  getPermission: () => Promise<PermissionInfo>;
  requestPermission: () => Promise<PermissionInfo>;
  sync: (upcoming: Reminder[]) => Promise<void>;
  clear: () => Promise<void>;
  sendTest: () => Promise<void>;
  getExactAlarms: () => Promise<ExactAlarmStatus>;
  requestExactAlarms: () => Promise<ExactAlarmStatus>;
  subscribeToOpens: (onOpen: (link: Href) => void) => () => void;
};
