import { useEffect } from 'react';
import { useThemeStore } from '@/store/themeStore';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { isDarkMode } = useThemeStore();
  
  // Force re-render när tema ändras
  useEffect(() => {
    // Detta kommer trigga om-rendering av alla child components
  }, [isDarkMode]);

  return <>{children}</>;
}
