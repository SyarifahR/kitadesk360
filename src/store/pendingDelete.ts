import { create } from 'zustand';

import { deleteItem } from '@/features/items/api';
import type { Item } from '@/features/items/logic';

export const UNDO_SECONDS = 5;

type PendingDelete = { item: Item; orgId: string; actorUid: string };

type State = {
  pending: PendingDelete | null;
  error: string | null;
  schedule: (entry: PendingDelete) => void;
  undo: () => void;
  commit: () => Promise<void>;
  clearError: () => void;
};

let timer: ReturnType<typeof setTimeout> | null = null;

function clearTimer() {
  if (timer) clearTimeout(timer);
  timer = null;
}

export const usePendingDelete = create<State>((set, get) => ({
  pending: null,
  error: null,
  schedule: (entry) => {
    const previous = get().pending;
    if (previous) void get().commit();
    clearTimer();
    set({ pending: entry, error: null });
    timer = setTimeout(() => void get().commit(), UNDO_SECONDS * 1000);
  },
  undo: () => {
    clearTimer();
    set({ pending: null });
  },
  commit: async () => {
    const entry = get().pending;
    if (!entry) return;
    clearTimer();
    set({ pending: null });
    try {
      await deleteItem(entry.orgId, entry.item, entry.actorUid);
    } catch {
      set({ error: `Could not delete "${entry.item.title}". Check your connection and try again.` });
    }
  },
  clearError: () => set({ error: null }),
}));
