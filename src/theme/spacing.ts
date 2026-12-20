import type { ViewStyle } from 'react-native';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const layout = {
  screenPadding: 16,
  cardGap: 12,
  maxContentWidth: 600,
  maxDashboardWidth: 1040,
  minTouchTarget: 48,
  controlHeight: 52,
} as const;

export const radius = {
  control: 12,
  card: 16,
  sheet: 24,
  pill: 999,
} as const;

export const shadows = {
  card: { boxShadow: '0 4px 16px rgba(11, 31, 77, 0.08)' } satisfies ViewStyle,
} as const;
