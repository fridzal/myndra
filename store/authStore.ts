import { create } from 'zustand';
import { User } from 'firebase/auth';

interface AuthState {
  user: User | null;
  userName: string;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setUserName: (name: string) => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  userName: '',
  isLoading: true,
  setUser: (user) => set({ user }),
  setUserName: (userName) => set({ userName }),
  setLoading: (isLoading) => set({ isLoading }),
}));
