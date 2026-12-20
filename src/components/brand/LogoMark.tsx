import { useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, G, Mask, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

import {
  fingerGaps,
  LOGO_OFFSET,
  LOGO_VIEWBOX,
  palmEdge,
  solidRects,
  thumb,
  thumbOutlineWidth,
} from './logoShapes';

type Props = {
  size?: number;
  color?: string;
  accessibilityLabel?: string;
};

export function LogoMark({ size = 48, color = colors.white, accessibilityLabel }: Props) {
  const maskId = `kd-cuts-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const decorative = !accessibilityLabel;

  return (
    <View
      style={{ width: size, height: size }}
      aria-hidden={decorative}
      accessible={decorative ? undefined : true}
      accessibilityRole={decorative ? undefined : 'image'}
      accessibilityLabel={accessibilityLabel}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${LOGO_VIEWBOX} ${LOGO_VIEWBOX}`}>
        <Defs>
          <Mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={LOGO_VIEWBOX} height={LOGO_VIEWBOX}>
            <Rect width={LOGO_VIEWBOX} height={LOGO_VIEWBOX} fill="#FFFFFF" />
            <G transform={LOGO_OFFSET}>
              <Path d={palmEdge.d} stroke="#000000" strokeWidth={palmEdge.strokeWidth} fill="none" />
              {fingerGaps.paths.map((d) => (
                <Path
                  key={d}
                  d={d}
                  stroke="#000000"
                  strokeWidth={fingerGaps.strokeWidth}
                  strokeLinecap="round"
                  fill="none"
                />
              ))}
              <Rect {...thumb} fill="none" stroke="#000000" strokeWidth={thumbOutlineWidth} />
              <Rect {...thumb} fill="#FFFFFF" />
            </G>
          </Mask>
        </Defs>
        <G mask={`url(#${maskId})`} fill={color}>
          <G transform={LOGO_OFFSET}>
            {solidRects.map((r, i) => (
              <Rect key={i} {...r} />
            ))}
          </G>
        </G>
      </Svg>
    </View>
  );
}
