import type { Ref } from 'react';
import { View, type ViewInstance, type ViewProps } from 'react-native';

import { makeStyles, radius, spacing } from '@/theme';

export function Card({ style, ...rest }: ViewProps & { ref?: Ref<ViewInstance> }) {
  const styles = useStyles();
  return <View {...rest} style={[styles.card, style]} />;
}

export function AccentCard({ style, ...rest }: ViewProps) {
  const styles = useStyles();
  return <View {...rest} style={[styles.card, styles.accent, style]} />;
}

const useStyles = makeStyles((colors) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.lg,
    boxShadow: `0 4px 16px ${colors.shadow}`,
  },
  accent: {
    backgroundColor: colors.primary,
  },
}));
