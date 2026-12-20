import { View } from 'react-native';

import { makeStyles, radius, useColors } from '@/theme';

type Props = {
  value: number;
  label: string;
  color?: string;
};

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function ProgressBar({ value, label, color }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const progress = clampProgress(value);
  const percent = Math.round(progress * 100);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent, text: `${percent}%` }}
      style={styles.track}
    >
      <View style={[styles.fill, { width: `${percent}%`, backgroundColor: color ?? colors.primary }]} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
  },
}));
