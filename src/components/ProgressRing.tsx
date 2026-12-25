import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useColors } from '@/theme';

import { clampProgress } from './ProgressBar';

type Props = { value: number; size: number; label: string; color?: string; children?: ReactNode };

export function ProgressRing({ value, size, label, color, children }: Props) {
  const colors = useColors();
  const progress = clampProgress(value);
  const percent = Math.round(progress * 100);
  const width = Math.max(4, Math.round(size / 10));
  const r = (size - width) / 2;
  const around = 2 * Math.PI * r;
  const middle = size / 2;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent, text: `${percent}%` }}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size}>
        <Circle cx={middle} cy={middle} r={r} stroke={colors.surfaceMuted} strokeWidth={width} fill="none" />
        {progress > 0 ? (
          <Circle
            cx={middle}
            cy={middle}
            r={r}
            stroke={color ?? colors.primary}
            strokeWidth={width}
            strokeLinecap="round"
            strokeDasharray={[around * progress, around]}
            transform={`rotate(-90 ${middle} ${middle})`}
            fill="none"
          />
        ) : null}
      </Svg>
      <View style={styles.middle}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
