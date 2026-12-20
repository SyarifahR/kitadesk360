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

export const colors = {
  ...palette,
  primary: palette.royal600,
  primaryPressed: palette.navy700,
  primaryLight: palette.royal100,
  focus: palette.royal500,
  surface: palette.white,
  surfaceMuted: '#ECEFF6',
  border: '#D9DFEB',
  textPrimary: palette.navy900,
  textOnPrimary: palette.white,
  gradientStart: palette.navy900,
  gradientEnd: palette.navy700,
  onNavyPressed: 'rgba(255, 255, 255, 0.14)',
  scrim: 'rgba(11, 31, 77, 0.45)',
  success: '#16A34A',
  warning: '#D97706',
  error: '#DC2626',
  successText: '#15803D',
  warningText: '#B45309',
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
} as const;

export type ColorName = keyof typeof colors;

export const itemTypeColors = {
  appointment: { solid: colors.appointment, tint: colors.appointmentTint },
  meeting: { solid: colors.meeting, tint: colors.meetingTint },
  task: { solid: colors.task, tint: colors.taskTint },
} as const;

export const headerSubtitleOpacity = 0.85;
