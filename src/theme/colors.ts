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

type AccentSet = Record<
  | 'primary'
  | 'primaryPressed'
  | 'primaryLight'
  | 'focus'
  | 'background'
  | 'surface'
  | 'surfaceMuted'
  | 'border'
  | 'textPrimary'
  | 'textSecondary'
  | 'gradientStart'
  | 'gradientEnd'
  | 'wash'
  | 'washSecond',
  string
>;

const accents: Record<ColorScheme, Record<Accent, AccentSet>> = {
  light: {
    royal: {
      primary: palette.royal600,
      primaryPressed: palette.navy700,
      primaryLight: palette.royal100,
      focus: palette.royal500,
      background: '#F1F5FF',
      surfaceMuted: '#E6ECFA',
      border: '#CFD8EE',
      textPrimary: palette.navy900,
      textSecondary: '#4E586E',
      gradientStart: palette.navy900,
      gradientEnd: '#1B3F9C',
      wash: '#CFDDFF',
      washSecond: '#CDEBF6',
      surface: palette.white,
    },
    teal: {
      primary: '#0C6A62',
      primaryPressed: '#134E4A',
      primaryLight: '#D3F0EB',
      focus: '#14B8A6',
      background: '#EDF8F6',
      surfaceMuted: '#DDEFEC',
      border: '#C0DDD8',
      textPrimary: '#0A332F',
      textSecondary: '#45605B',
      gradientStart: '#04332F',
      gradientEnd: '#0B6B62',
      wash: '#BDE9E0',
      washSecond: '#CDEFCB',
      surface: palette.white,
    },
    gold: {
      primary: '#87590A',
      primaryPressed: '#5C3D07',
      primaryLight: '#FBE8BD',
      focus: '#C9952C',
      background: '#FDF8EC',
      surfaceMuted: '#F5EBD3',
      border: '#E5D4AC',
      textPrimary: '#33230A',
      textSecondary: '#665840',
      gradientStart: '#2E1D03',
      gradientEnd: '#6B470C',
      wash: '#FADF9C',
      washSecond: '#F9DAC6',
      surface: palette.white,
    },
  },
  dark: {
    royal: {
      primary: '#8AADFF',
      primaryPressed: '#B3C9FF',
      primaryLight: '#1F2E57',
      focus: '#A9C2FF',
      background: '#0A1224',
      surfaceMuted: '#1D2841',
      border: '#2C3956',
      textPrimary: '#E9EEF8',
      textSecondary: '#A9B4CA',
      gradientStart: '#07102A',
      gradientEnd: '#17307A',
      wash: '#1B347C',
      washSecond: '#0E4154',
      surface: '#141D33',
    },
    teal: {
      primary: '#5ED3C5',
      primaryPressed: '#8FE3D9',
      primaryLight: '#134541',
      focus: '#7FE0D4',
      background: '#061A18',
      surfaceMuted: '#173632',
      border: '#28504A',
      textPrimary: '#E4F5F2',
      textSecondary: '#A6C2BC',
      gradientStart: '#03201D',
      gradientEnd: '#0A4F48',
      wash: '#0B4A43',
      washSecond: '#1E4A2C',
      surface: '#0F2926',
    },
    gold: {
      primary: '#E8C06A',
      primaryPressed: '#F2D594',
      primaryLight: '#46360F',
      focus: '#F0CF83',
      background: '#171106',
      surfaceMuted: '#332713',
      border: '#4F3D1F',
      textPrimary: '#F8F1E1',
      textSecondary: '#C8B998',
      gradientStart: '#1C1303',
      gradientEnd: '#523808',
      wash: '#54390A',
      washSecond: '#5A2F14',
      surface: '#241B0C',
    },
  },
};

type Widen<T> = { [K in keyof T]: T[K] extends ColorScheme ? ColorScheme : string };

const lightBase = {
  ...palette,
  scheme: 'light' as ColorScheme,
  textOnPrimary: palette.white,
  textOnHeader: palette.white,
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
  textOnPrimary: '#0B1220',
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

export type ThemeColors = Readonly<Omit<Widen<typeof lightBase>, keyof AccentSet> & AccentSet & { accent: Accent }>;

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
