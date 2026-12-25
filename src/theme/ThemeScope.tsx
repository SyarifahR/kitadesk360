import { useIsFocused } from 'expo-router';
import { startTransition, useEffect, useState, type ReactNode } from 'react';

import { takeTurn } from './turns';
import { LookContext, useLiveLook } from './useTheme';

export function ThemeScope({ children }: { children: ReactNode }) {
  const live = useLiveLook();
  const focused = useIsFocused();
  const [shown, setShown] = useState(live);

  useEffect(() => {
    if (shown === live) return undefined;
    const change = () => startTransition(() => setShown(live));
    if (!focused) return takeTurn(change);
    change();
    return undefined;
  }, [shown, live, focused]);

  return <LookContext value={shown}>{children}</LookContext>;
}

export function themedScreen({ children }: { children: ReactNode }) {
  return <ThemeScope>{children}</ThemeScope>;
}
