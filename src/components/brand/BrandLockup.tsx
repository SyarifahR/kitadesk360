import { StyleSheet, View } from 'react-native';

import { colors, fontFamily, maxFontScale } from '@/theme';

import { AppText } from '../AppText';
import { LogoMark } from './LogoMark';

type Props = {
  tone?: 'onDark' | 'onLight';
  size?: 'medium' | 'large';
};

export function BrandLockup({ tone = 'onDark', size = 'medium' }: Props) {
  const color = tone === 'onDark' ? colors.white : colors.navy900;
  const markSize = size === 'large' ? 64 : 44;
  const fontSize = size === 'large' ? 30 : 22;

  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel="KitaDesk360">
      <LogoMark size={markSize} color={color} />
      <AppText
        color={color}
        maxFontSizeMultiplier={maxFontScale}
        style={{ fontFamily: fontFamily.semiBold, fontSize, lineHeight: Math.round(fontSize * 1.2) }}
      >
        KitaDesk360
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
