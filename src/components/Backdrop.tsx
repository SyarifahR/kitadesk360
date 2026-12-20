import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useThemePrefs } from '@/store/theme';
import { BACKDROP_MAX_OPACITY, useColors, type Backdrop as BackdropStyle } from '@/theme';

type Props = {
  style?: BackdropStyle;
  strength?: number;
};

export function Backdrop({ style, strength = 1 }: Props) {
  const MAX = BACKDROP_MAX_OPACITY * strength;
  const chosen = useThemePrefs((s) => s.backdrop);
  const colors = useColors();
  const raw = useId();
  const id = `kd${raw.replace(/[^a-zA-Z0-9]/g, '')}`;
  const kind = style ?? chosen;
  const ink = colors.primary;

  if (kind === 'plain') return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden testID={`backdrop-${kind}`}>
      {kind === 'grid' ? (
        <Svg width="100%" height="100%">
          <Defs>
            <Pattern id={`${id}d`} width={22} height={22} patternUnits="userSpaceOnUse">
              <Circle cx={11} cy={11} r={1.3} fill={ink} fillOpacity={MAX} />
            </Pattern>
            <LinearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.background} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.background} stopOpacity={0.9} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id}d)`} />
          <Rect width="100%" height="100%" fill={`url(#${id}f)`} />
        </Svg>
      ) : (
        <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
          {kind === 'mist' ? (
            <>
              <Defs>
                <LinearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor={ink} stopOpacity={MAX} />
                  <Stop offset="0.5" stopColor={ink} stopOpacity={0} />
                  <Stop offset="1" stopColor={colors.meeting} stopOpacity={MAX * 0.8} />
                </LinearGradient>
              </Defs>
              <Rect width={400} height={800} fill={`url(#${id}m)`} />
            </>
          ) : null}
          {kind === 'orbs' ? (
            <>
              <Defs>
                <RadialGradient id={`${id}a`} cx="0.5" cy="0.5" r="0.5">
                  <Stop offset="0" stopColor={ink} stopOpacity={MAX} />
                  <Stop offset="1" stopColor={ink} stopOpacity={0} />
                </RadialGradient>
                <RadialGradient id={`${id}b`} cx="0.5" cy="0.5" r="0.5">
                  <Stop offset="0" stopColor={colors.meeting} stopOpacity={MAX * 0.8} />
                  <Stop offset="1" stopColor={colors.meeting} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={360} cy={150} r={230} fill={`url(#${id}a)`} />
              <Circle cx={30} cy={700} r={260} fill={`url(#${id}b)`} />
            </>
          ) : null}
          {kind === 'waves' ? (
            <>
              {[0, 1, 2, 3, 4].map((i) => (
                <Path
                  key={`b${i}`}
                  d={`M-20 ${620 + i * 26} C 90 ${560 + i * 26}, 210 ${720 + i * 26}, 420 ${600 + i * 26}`}
                  stroke={ink}
                  strokeOpacity={MAX * (1 - i * 0.15)}
                  strokeWidth={1.4}
                  fill="none"
                />
              ))}
              {[0, 1, 2].map((i) => (
                <Path
                  key={`t${i}`}
                  d={`M180 ${-20 + i * 24} C 260 ${70 + i * 24}, 330 ${10 + i * 24}, 420 ${110 + i * 24}`}
                  stroke={colors.meeting}
                  strokeOpacity={MAX * (0.9 - i * 0.2)}
                  strokeWidth={1.4}
                  fill="none"
                />
              ))}
            </>
          ) : null}
        </Svg>
      )}
    </View>
  );
}
