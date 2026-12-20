import { StyleSheet, useColorScheme } from 'react-native';

import { useThemePrefs } from '@/store/theme';

import { buildColors, type ColorScheme, type ThemeColors } from './colors';

export function useScheme(): ColorScheme {
  const device = useColorScheme();
  const mode = useThemePrefs((s) => s.mode);
  if (mode === 'system') return device === 'dark' ? 'dark' : 'light';
  return mode;
}

export function useColors(): ThemeColors {
  const scheme = useScheme();
  const accent = useThemePrefs((s) => s.accent);
  return buildColors(scheme, accent);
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
