import { create } from 'zustand';

import type { PushToken } from '@/features/notifications/device.types';

type PushState = {
  device: PushToken['status'] | null;
  registered: { orgId: string; uid: string; token: string } | null;
  openItemId: string | null;
  openChat: string | null;
  setDevice: (device: PushToken['status'] | null) => void;
  setRegistered: (registered: PushState['registered']) => void;
  setOpenItem: (openItemId: string | null) => void;
  setOpenChat: (openChat: string | null) => void;
};

export const usePush = create<PushState>((set) => ({
  device: null,
  registered: null,
  openItemId: null,
  openChat: null,
  setDevice: (device) => set({ device }),
  setRegistered: (registered) => set({ registered }),
  setOpenItem: (openItemId) => set({ openItemId }),
  setOpenChat: (openChat) => set({ openChat }),
}));
