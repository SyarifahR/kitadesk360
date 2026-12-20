import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { BACKDROPS, type Backdrop } from '@/theme/backdrops';
import { ACCENTS, type Accent } from '@/theme/colors';

export const THEME_MODES = ['system', 'light', 'dark'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const themeModeLabels: Record<ThemeMode, string> = {
  system: 'Match device',
  light: 'Light',
  dark: 'Dark',
};

export type ThemePrefs = { mode: ThemeMode; accent: Accent; backdrop: Backdrop };

export const DEFAULT_THEME: ThemePrefs = { mode: 'system', accent: 'royal', backdrop: 'mist' };

type ThemeState = ThemePrefs & {
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: Accent) => void;
  setBackdrop: (backdrop: Backdrop) => void;
  reset: () => void;
};

export const THEME_STORE_VERSION = 1;

function pick<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return list.includes(value as T) ? (value as T) : fallback;
}

export function migrateTheme(persisted: unknown): ThemePrefs {
  const raw = (persisted ?? {}) as Record<string, unknown>;
  return {
    mode: pick(THEME_MODES, raw.mode, DEFAULT_THEME.mode),
    accent: pick(ACCENTS, raw.accent, DEFAULT_THEME.accent),
    backdrop: pick(BACKDROPS, raw.backdrop, DEFAULT_THEME.backdrop),
  };
}

export const useThemePrefs = create<ThemeState>()(
  persist(
    (set) => ({
      ...DEFAULT_THEME,
      setMode: (mode) => set({ mode }),
      setAccent: (accent) => set({ accent }),
      setBackdrop: (backdrop) => set({ backdrop }),
      reset: () => set(DEFAULT_THEME),
    }),
    {
      name: 'kitadesk-theme',
      version: THEME_STORE_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ mode: s.mode, accent: s.accent, backdrop: s.backdrop }),
      migrate: (persisted) => migrateTheme(persisted),
      merge: (persisted, current) => ({ ...current, ...migrateTheme(persisted) }),
    },
  ),
);
