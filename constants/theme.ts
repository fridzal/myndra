import { useThemeStore } from '@/store/themeStore';

export const lightColors = {
  primary: '#7577D1',
  primaryLight: '#dedef0ff',
  secondary: '#1565C0',
  background: '#F5F5FA',
  white: '#FFFFFF',
  border: '#DDDDE8',
  inputBg: '#F8F8FC',
  textPrimary: '#1A1A1A',
  textSecondary: '#888888',
  buttonText: '#FFFFFF',
  error: '#D32F2F',
};

export const darkColors = {
  primary: '#9B9DE0',
  primaryLight: '#2A2A3E',
  secondary: '#3498DB',
  background: '#121212',
  white: '#1E1E1E',
  border: '#2C2C2C',
  inputBg: '#252525',
  textPrimary: '#FFFFFF',
  textSecondary: '#B0B0B0',
  buttonText: '#FFFFFF',
  error: '#E74C3C',
};

// Hook för att få aktuella färger - måste användas i komponenter
export function useColors() {
  const isDarkMode = useThemeStore((state) => state.isDarkMode);
  return isDarkMode ? darkColors : lightColors;
}

// Default export
export const colors = lightColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  full: 8,
};

export const fonts = {
  regular: 'DMSans_400Regular',
  medium: 'DMSans_500Medium',
  bold: 'DMSans_700Bold',
};

export const typography = {
  title: { fontSize: 32, fontFamily: fonts.bold },
  subtitle: { fontSize: 15, lineHeight: 22, fontFamily: fonts.regular },
  body: { fontSize: 15, fontFamily: fonts.regular },
  small: { fontSize: 13, fontFamily: fonts.regular },
  button: { fontSize: 16, fontFamily: fonts.bold },
};

