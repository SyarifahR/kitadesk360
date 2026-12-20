export const palette = {
  navy900: '#0B1F4D',
  navy700: '#142F6E',
  royal600: '#2457D6',
  royal500: '#3A6FF0',
  royal100: '#E6EDFC',
  white: '#FFFFFF',
  background: '#F4F6FB',
  textSecondary: '#5B6478',
} as const;

export const COLOR_SCHEMES = ['light', 'dark'] as const;
export type ColorScheme = (typeof COLOR_SCHEMES)[number];

export const ACCENTS = ['royal', 'teal', 'gold'] as const;
export type Accent = (typeof ACCENTS)[number];

export const accentLabels: Record<Accent, string> = {
  royal: 'Royal blue',
  teal: 'Teal',
  gold: 'Gold',
};

type AccentSet = {
  primary: string;
  primaryPressed: string;
  primaryLight: string;
  focus: string;
};

const accents: Record<ColorScheme, Record<Accent, AccentSet>> = {
  light: {
    royal: { primary: palette.royal600, primaryPressed: palette.navy700, primaryLight: palette.royal100, focus: palette.royal500 },
    teal: { primary: '#0C6A62', primaryPressed: '#134E4A', primaryLight: '#DDF2EF', focus: '#14B8A6' },
    gold: { primary: '#87590A', primaryPressed: '#5C3D07', primaryLight: '#F6ECD7', focus: '#C9952C' },
  },
  dark: {
    royal: { primary: '#8AADFF', primaryPressed: '#B3C9FF', primaryLight: '#1F2E57', focus: '#A9C2FF' },
    teal: { primary: '#5ED3C5', primaryPressed: '#8FE3D9', primaryLight: '#123A38', focus: '#7FE0D4' },
    gold: { primary: '#E8C06A', primaryPressed: '#F2D594', primaryLight: '#3A2E14', focus: '#F0CF83' },
  },
};

type Widen<T> = { [K in keyof T]: T[K] extends ColorScheme ? ColorScheme : string };

const lightBase = {
  ...palette,
  scheme: 'light' as ColorScheme,
  surface: palette.white,
  surfaceMuted: '#ECEFF6',
  border: '#D9DFEB',
  textPrimary: palette.navy900,
  textOnPrimary: palette.white,
  textOnHeader: palette.white,
  gradientStart: palette.navy900,
  gradientEnd: palette.navy700,
  onNavyPressed: 'rgba(255, 255, 255, 0.14)',
  scrim: 'rgba(11, 31, 77, 0.45)',
  shadow: 'rgba(11, 31, 77, 0.08)',
  success: '#16A34A',
  warning: '#D97706',
  error: '#DC2626',
  successText: '#166534',
  warningText: '#92400E',
  errorText: '#B91C1C',
  successTint: '#DCFCE7',
  warningTint: '#FEF3C7',
  errorTint: '#FEE2E2',
  appointment: palette.royal600,
  meeting: '#0E7490',
  task: palette.navy700,
  appointmentTint: palette.royal100,
  meetingTint: '#E0F2F7',
  taskTint: '#E4E8F2',
};

const darkBase: Widen<typeof lightBase> = {
  ...lightBase,
  scheme: 'dark',
  background: '#0B1220',
  textSecondary: '#A6B1C7',
  surface: '#141D30',
  surfaceMuted: '#1D2841',
  border: '#2C3956',
  textPrimary: '#E9EEF8',
  textOnPrimary: '#0B1220',
  gradientStart: '#07102A',
  gradientEnd: '#132550',
  scrim: 'rgba(0, 0, 0, 0.6)',
  shadow: 'rgba(0, 0, 0, 0.35)',
  success: '#22C55E',
  warning: '#F59E0B',
  error: '#F87171',
  successText: '#4ADE80',
  warningText: '#FBBF24',
  errorText: '#FCA5A5',
  successTint: '#11301F',
  warningTint: '#38290B',
  errorTint: '#3D1619',
  appointment: '#8AADFF',
  meeting: '#5CC8DE',
  task: '#B9C6E6',
  appointmentTint: '#1F2E57',
  meetingTint: '#12343D',
  taskTint: '#232D46',
};

export type ThemeColors = Readonly<Widen<typeof lightBase> & AccentSet & { accent: Accent }>;

const built = new Map<string, ThemeColors>();

export function buildColors(scheme: ColorScheme, accent: Accent): ThemeColors {
  const key = `${scheme}:${accent}`;
  const found = built.get(key);
  if (found) return found;
  const base: Widen<typeof lightBase> = scheme === 'dark' ? darkBase : lightBase;
  const result: ThemeColors = Object.freeze({ ...base, ...accents[scheme][accent], accent });
  built.set(key, result);
  return result;
}

export const lightColors = buildColors('light', 'royal');

export type ItemTone = { solid: string; tint: string };

export function typeTone(c: ThemeColors, type: 'appointment' | 'meeting' | 'task'): ItemTone {
  return { solid: c[type], tint: c[`${type}Tint`] };
}

export const headerSubtitleOpacity = 0.85;
