import { create } from 'zustand';

import type { Announcement } from '@/features/announcements/logic';

type Data = {
  posts: Announcement[] | null;
  readAt: number | null | undefined;
};

type State = Data & {
  update: (patch: Partial<Data>) => void;
  clear: () => void;
};

const empty: Data = { posts: null, readAt: undefined };

export const useAnnouncements = create<State>((set) => ({
  ...empty,
  update: (patch) => set(patch),
  clear: () => set(empty),
}));
