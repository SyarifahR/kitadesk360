import { create } from 'zustand';

export const NOTICE_SECONDS = 6;

type State = {
  text: string | null;
  undo: (() => void) | null;
  show: (text: string, undo?: () => void) => void;
  clear: () => void;
};

let timer: ReturnType<typeof setTimeout> | null = null;

export const useNotice = create<State>((set) => ({
  text: null,
  undo: null,
  show: (text, undo) => {
    if (timer) clearTimeout(timer);
    set({ text, undo: undo ?? null });
    timer = setTimeout(() => set({ text: null, undo: null }), NOTICE_SECONDS * 1000);
  },
  clear: () => {
    if (timer) clearTimeout(timer);
    timer = null;
    set({ text: null, undo: null });
  },
}));
