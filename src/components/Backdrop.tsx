import { LinearGradient } from 'expo-linear-gradient';
import { useId } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

import { useLook, type Backdrop as BackdropStyle, type ThemeColors } from '@/theme';
import { blend } from '@/theme/contrast';

type Props = {
  style?: BackdropStyle;
  colors?: ThemeColors;
  scale?: number;
};

const WIDE = 768;
const TRIANGLE_STRENGTH = 0.5;

export function Backdrop({ style, colors: given, scale }: Props) {
  const look = useLook();
  const { width } = useWindowDimensions();
  const colors = given ?? look.colors;
  const kind = style ?? look.backdrop;
  if (kind === 'plain') return null;
  const size = scale ?? (width >= WIDE ? 1.6 : 1);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]} aria-hidden testID={`backdrop-${kind}`}>
      {kind === 'mist' ? (
        <LinearGradient
          colors={[colors.wash, colors.background, colors.washSecond]}
          locations={[0, 0.5, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {kind === 'waves' ? <Waves colors={colors} /> : null}
      {kind === 'orbs' ? <Orbs colors={colors} size={size} /> : null}
      {kind === 'grid' || kind === 'facets' ? <Repeat kind={kind} colors={colors} size={size} /> : null}
    </View>
  );
}

function Waves({ colors }: { colors: ThemeColors }) {
  return (
    <View style={styles.waves}>
      <Svg width="100%" height="100%" viewBox="0 0 400 300" preserveAspectRatio="none">
        <Path d="M0 70 C 70 10, 140 10, 210 60 S 340 120, 400 50 V 300 H 0 Z" fill={colors.washSecond} />
        <Path d="M0 150 C 60 200, 130 190, 200 140 S 330 80, 400 140 V 300 H 0 Z" fill={colors.wash} />
        <Path d="M0 240 C 80 190, 150 200, 220 240 S 340 280, 400 225 V 300 H 0 Z" fill={colors.washSecond} />
      </Svg>
    </View>
  );
}

function Orbs({ colors, size }: { colors: ThemeColors; size: number }) {
  const orb = (diameter: number, color: string, place: object) => (
    <View style={[styles.orb, { width: diameter * size, height: diameter * size, borderRadius: (diameter * size) / 2, backgroundColor: color }, place]} />
  );
  return (
    <>
      {orb(340, colors.wash, { top: 60 * size, right: -130 * size })}
      {orb(110, colors.washSecond, { top: 350 * size, right: 130 * size })}
      {orb(320, colors.washSecond, { bottom: -90 * size, left: -130 * size })}
      {orb(80, colors.wash, { bottom: 60 * size, left: 200 * size })}
    </>
  );
}

function Repeat({ kind, colors, size }: { kind: 'grid' | 'facets'; colors: ThemeColors; size: number }) {
  const id = `kd${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const step = (kind === 'grid' ? 26 : 72) * Math.max(size, 0.5);
  const half = step / 2;
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <Pattern id={id} width={step} height={step} patternUnits="userSpaceOnUse">
          {kind === 'grid' ? (
            <Circle cx={half} cy={half} r={step * 0.14} fill={colors.wash} />
          ) : (
            <>
              <Path d={`M0 0 H${step} L${half} ${half} Z`} fill={blend(colors.wash, colors.background, TRIANGLE_STRENGTH)} />
              <Path d={`M0 ${step} H${step} L${half} ${half} Z`} fill={blend(colors.washSecond, colors.background, TRIANGLE_STRENGTH)} />
            </>
          )}
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  waves: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  orb: { position: 'absolute' },
});
