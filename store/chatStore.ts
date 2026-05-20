import { create } from 'zustand';

type ChatStore = {
  unreadProjectId: string | null;
  hasUnread: boolean;
  isChatActive: boolean;
  setUnread: (projectId: string) => void;
  clearUnread: () => void;
  setChatActive: (active: boolean) => void;
};

export const useChatStore = create<ChatStore>((set) => ({
  unreadProjectId: null,
  hasUnread: false,
  isChatActive: false,
  setUnread: (projectId) => set({ unreadProjectId: projectId, hasUnread: true }),
  clearUnread: () => set({ unreadProjectId: null, hasUnread: false }),
  setChatActive: (active) => set({ isChatActive: active }),
}));
