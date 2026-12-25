import { create } from 'zustand';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { deleteItem, loadItem } from '@/features/items/api';
import type { Item } from '@/features/items/logic';

export const UNDO_SECONDS = 5;
const FINISH_WAIT_MS = 3000;
const STORAGE_KEY = 'kitadesk-pending-delete';

type PendingDelete = { item: Item; orgId: string; actorUid: string };

type State = {
  pending: PendingDelete | null;
  error: string | null;
  schedule: (entry: PendingDelete) => void;
  undo: () => void;
  commit: () => Promise<void>;
  clearError: () => void;
  finish: () => Promise<void>;
  resume: (orgId: string, uid: string) => Promise<void>;
  reset: () => void;
};

let timer: ReturnType<typeof setTimeout> | null = null;

function clearTimer() {
  if (timer) clearTimeout(timer);
  timer = null;
}

function remember(entry: PendingDelete | null) {
  const saved = entry
    ? AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ orgId: entry.orgId, itemId: entry.item.id, actorUid: entry.actorUid }))
    : AsyncStorage.removeItem(STORAGE_KEY);
  saved.catch(() => undefined);
}

export const usePendingDelete = create<State>((set, get) => ({
  pending: null,
  error: null,
  schedule: (entry) => {
    const previous = get().pending;
    if (previous) void get().commit();
    clearTimer();
    set({ pending: entry, error: null });
    remember(entry);
    timer = setTimeout(() => void get().commit(), UNDO_SECONDS * 1000);
  },
  undo: () => {
    clearTimer();
    remember(null);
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
    if (!get().pending) remember(null);
  },
  clearError: () => set({ error: null }),
  finish: async () => {
    if (!get().pending) return;
    let waiting: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<void>((resolve) => {
      waiting = setTimeout(resolve, FINISH_WAIT_MS);
    });
    await Promise.race([get().commit(), limit]);
    clearTimeout(waiting);
  },
  resume: async (orgId, uid) => {
    const text = await AsyncStorage.getItem(STORAGE_KEY).catch(() => null);
    if (!text || get().pending) return;
    const saved = JSON.parse(text) as { orgId?: string; itemId?: string; actorUid?: string };
    if (saved.orgId !== orgId || saved.actorUid !== uid || !saved.itemId) return;
    remember(null);
    const item = await loadItem(orgId, saved.itemId);
    if (item) await deleteItem(orgId, item, uid);
  },
  reset: () => {
    clearTimer();
    set({ pending: null, error: null });
  },
}));
