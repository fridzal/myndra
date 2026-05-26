import { create } from 'zustand';
import { Appearance, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'light' | 'dark' | 'auto';

type ThemeStore = {
  themeMode: ThemeMode;
  isDarkMode: boolean;
  setThemeMode: (mode: ThemeMode) => void;
  setDarkMode: (isDark: boolean) => void;
  loadTheme: () => void;
};

function getSystemDark(): boolean {
  return Appearance.getColorScheme() === 'dark';
}

export const useThemeStore = create<ThemeStore>((set, get) => ({
  themeMode: 'auto',
  isDarkMode: getSystemDark(),
  setThemeMode: (mode: ThemeMode) => {
    const isDark = mode === 'auto' ? getSystemDark() : mode === 'dark';
    set({ themeMode: mode, isDarkMode: isDark });
    AsyncStorage.setItem('themeMode', mode).catch(() => {});
  },
  setDarkMode: (isDark: boolean) => {
    const mode = isDark ? 'dark' : 'light';
    set({ themeMode: mode, isDarkMode: isDark });
    AsyncStorage.setItem('themeMode', mode).catch(() => {});
  },
  loadTheme: () => {
    AsyncStorage.getItem('themeMode').then((stored) => {
      if (stored && (stored === 'light' || stored === 'dark' || stored === 'auto')) {
        const isDark = stored === 'auto' ? getSystemDark() : stored === 'dark';
        set({ themeMode: stored as ThemeMode, isDarkMode: isDark });
      }
    }).catch(() => {});

    // Lyssna på systemändringar
    try {
      Appearance.addChangeListener(({ colorScheme }) => {
        const { themeMode } = get();
        if (themeMode === 'auto') {
          set({ isDarkMode: colorScheme === 'dark' });
        }
      });
    } catch {}
  },
}));
