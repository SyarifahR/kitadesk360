import { create } from 'zustand';

type State = { height: number; setHeight: (height: number) => void };

export const useTopStrip = create<State>((set) => ({
  height: 0,
  setHeight: (height) => set({ height }),
}));
