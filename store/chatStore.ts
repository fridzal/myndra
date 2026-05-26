import { create } from 'zustand';

type ChatStore = {
  unreadProjectId: string | null;
  unreadProjects: Set<string>;
  hasUnread: boolean;
  isChatActive: boolean;
  activeProjectId: string | null;
  setUnread: (projectId: string) => void;
  clearUnread: (projectId?: string) => void;
  setChatActive: (active: boolean, projectId?: string) => void;
  hasUnreadForProject: (projectId: string) => boolean;
};

export const useChatStore = create<ChatStore>((set, get) => ({
  unreadProjectId: null,
  unreadProjects: new Set(),
  hasUnread: false,
  isChatActive: false,
  activeProjectId: null,
  setUnread: (projectId) => set((state) => {
    const newSet = new Set(state.unreadProjects);
    newSet.add(projectId);
    return { unreadProjectId: projectId, unreadProjects: newSet, hasUnread: true };
  }),
  clearUnread: (projectId?: string) => set((state) => {
    if (projectId) {
      const newSet = new Set(state.unreadProjects);
      newSet.delete(projectId);
      return { unreadProjects: newSet, hasUnread: newSet.size > 0, unreadProjectId: null };
    }
    return { unreadProjectId: null, unreadProjects: new Set(), hasUnread: false };
  }),
  setChatActive: (active, projectId) => set({ isChatActive: active, activeProjectId: active ? (projectId || null) : null }),
  hasUnreadForProject: (projectId) => get().unreadProjects.has(projectId),
}));
