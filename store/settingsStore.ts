import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

type SettingsStore = {
  confettiEnabled: boolean;
  setConfettiEnabled: (enabled: boolean) => void;
  loadSettings: () => void;
};

export const useSettingsStore = create<SettingsStore>((set) => ({
  confettiEnabled: true,
  setConfettiEnabled: (enabled) => {
    set({ confettiEnabled: enabled });
    AsyncStorage.setItem('confettiEnabled', JSON.stringify(enabled)).catch(() => {});
  },
  loadSettings: () => {
    AsyncStorage.getItem('confettiEnabled').then((val) => {
      if (val !== null) set({ confettiEnabled: JSON.parse(val) });
    }).catch(() => {});
  },
}));
