import { create } from 'zustand';

// Simple storage that works everywhere
const storage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return localStorage.getItem(key);
      }
    } catch (e) {
      console.warn('Storage not available:', e);
    }
    return null;
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(key, value);
      }
    } catch (e) {
      console.warn('Storage not available:', e);
    }
  },
};

type ThemeStore = {
  isDarkMode: boolean;
  setDarkMode: (isDark: boolean) => void;
  loadTheme: () => void;
};

export const useThemeStore = create<ThemeStore>((set) => ({
  isDarkMode: false,
  setDarkMode: (isDark: boolean) => {
    set({ isDarkMode: isDark });
    storage.setItem('darkMode', JSON.stringify(isDark));
  },
  loadTheme: () => {
    try {
      const stored = storage.getItem('darkMode');
      if (stored !== null) {
        set({ isDarkMode: JSON.parse(stored) });
      }
    } catch (error) {
      console.error('Error loading theme:', error);
    }
  },
}));
