import { createContext, useContext, useMemo } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

import { useThemePrefs } from '@/store/theme';

import type { Backdrop } from './backdrops';
import { buildColors, type ColorScheme, type ThemeColors } from './colors';

export type Look = { colors: ThemeColors; backdrop: Backdrop };

export const LookContext = createContext<Look | null>(null);

function useChosenLook(given: Look | null): Look {
  const device = useColorScheme();
  const mode = useThemePrefs((s) => (given ? 'light' : s.mode));
  const accent = useThemePrefs((s) => (given ? 'royal' : s.accent));
  const backdrop = useThemePrefs((s) => (given ? 'plain' : s.backdrop));
  const scheme: ColorScheme = mode === 'system' ? (device === 'dark' ? 'dark' : 'light') : mode;
  const colors = buildColors(scheme, accent);
  const live = useMemo(() => ({ colors, backdrop }), [colors, backdrop]);
  return given ?? live;
}

export function useLiveLook(): Look {
  return useChosenLook(null);
}

export function useLook(): Look {
  return useChosenLook(useContext(LookContext));
}

export function useColors(): ThemeColors {
  return useLook().colors;
}

type Styles = Parameters<typeof StyleSheet.create>[0];

export function makeStyles<S extends Styles>(factory: (colors: ThemeColors) => S): () => Readonly<S> {
  const cache = new WeakMap<ThemeColors, Readonly<S>>();
  return function useStyles() {
    const colors = useColors();
    const found = cache.get(colors);
    if (found) return found;
    const styles = StyleSheet.create(factory(colors));
    cache.set(colors, styles);
    return styles;
  };
}
