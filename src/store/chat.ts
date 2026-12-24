import { create } from 'zustand';

import type { ChatChannel, ChatRead } from '@/features/chat/logic';

type ChatData = {
  team: ChatChannel | null | undefined;
  teamRead: ChatRead | null | undefined;
  direct: ChatChannel[] | undefined;
  error: boolean;
};

type ChatState = ChatData & {
  update: (patch: Partial<ChatData>) => void;
  clear: () => void;
};

const empty: ChatData = { team: undefined, teamRead: undefined, direct: undefined, error: false };

export const useChat = create<ChatState>((set) => ({
  ...empty,
  update: (patch) => set(patch),
  clear: () => set(empty),
}));
