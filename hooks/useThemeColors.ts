import { useThemeStore } from '@/store/themeStore';
import { lightColors, darkColors } from '@/constants/theme';

export function useThemeColors() {
  const { isDarkMode } = useThemeStore();
  return isDarkMode ? darkColors : lightColors;
}
