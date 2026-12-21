import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { pruneExpired, type Reminder } from '@/features/reminders/logic';
import type { PermissionInfo } from '@/features/reminders/notifications.types';

type Saved = { asked: boolean; dismissed: Record<string, number> };

type RemindersState = Saved & {
  reminders: Reminder[] | null;
  permission: PermissionInfo | null;
  syncRequest: number;
  setReminders: (reminders: Reminder[] | null) => void;
  setPermission: (permission: PermissionInfo) => void;
  requestSync: () => void;
  markAsked: () => void;
  dismiss: (reminder: Reminder) => void;
};

export const REMINDERS_STORE_VERSION = 1;

export function migrateReminders(persisted: unknown): Saved {
  const raw = (persisted ?? {}) as Record<string, unknown>;
  const dismissed = raw.dismissed && typeof raw.dismissed === 'object' ? Object.entries(raw.dismissed) : [];
  return {
    asked: raw.asked === true,
    dismissed: Object.fromEntries(dismissed.filter((e): e is [string, number] => typeof e[1] === 'number')),
  };
}

export const useReminders = create<RemindersState>()(
  persist(
    (set) => ({
      asked: false,
      dismissed: {},
      reminders: null,
      permission: null,
      syncRequest: 0,
      setReminders: (reminders) => set({ reminders }),
      setPermission: (permission) => set({ permission }),
      requestSync: () => set((s) => ({ syncRequest: s.syncRequest + 1 })),
      markAsked: () => set({ asked: true }),
      dismiss: (reminder) =>
        set((s) => ({ dismissed: { ...pruneExpired(s.dismissed, Date.now()), [reminder.fireKey]: reminder.expiresAt } })),
    }),
    {
      name: 'kitadesk-reminders',
      version: REMINDERS_STORE_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ asked: s.asked, dismissed: s.dismissed }),
      migrate: (persisted) => migrateReminders(persisted),
      merge: (persisted, current) => ({ ...current, ...migrateReminders(persisted) }),
    },
  ),
);

export async function remindersLoaded(): Promise<void> {
  if (useReminders.persist.hasHydrated()) return;
  await new Promise<void>((resolve) => {
    const stop = useReminders.persist.onFinishHydration(() => {
      stop();
      resolve();
    });
  });
}
