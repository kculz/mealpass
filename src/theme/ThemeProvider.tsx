import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { useColorScheme as useNativeWindColorScheme } from 'nativewind';

export type ThemeMode = 'light' | 'dark' | 'system';

type ThemeContextValue = {
  mode: ThemeMode;
  cycleMode: () => void;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const modes: ThemeMode[] = ['system', 'light', 'dark'];

export function ThemeProvider({ children }: PropsWithChildren) {
  const { setColorScheme } = useNativeWindColorScheme();
  const [mode, setMode] = useState<ThemeMode>('system');

  useEffect(() => {
    setColorScheme(mode);
  }, [mode, setColorScheme]);

  const value = useMemo(
    () => ({
      mode,
      setMode,
      cycleMode: () => setMode((current) => modes[(modes.indexOf(current) + 1) % modes.length]),
    }),
    [mode],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
