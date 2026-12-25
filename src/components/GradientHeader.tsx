import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { headerSubtitleOpacity, layout, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { LogoMark } from './brand/LogoMark';
import { useTopStrip } from './topStrip';

export const LONG_TITLE = 36;

type Props = {
  title: string;
  wide?: boolean;
  subtitle?: string;
  above?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
  logo?: boolean;
};

export function GradientHeader({ title, subtitle, above, left, right, children, logo = true, wide = false }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const strip = useTopStrip((s) => s.height);
  const { width } = useWindowDimensions();
  return (
    <LinearGradient
      colors={[colors.gradientStart, colors.gradientEnd]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.header, { paddingTop: (strip > 0 ? 0 : insets.top) + spacing.lg }]}
    >
      <View style={[styles.inner, wide && styles.wide]}>
        {above}
        <View style={styles.row}>
          {left}
          {logo ? <LogoMark size={44} /> : null}
          <View style={styles.titles}>
            <AppText variant={width < 360 ? 'h2' : 'h1'} color={colors.white} accessibilityRole="header" numberOfLines={3}>
              {title}
            </AppText>
            {subtitle ? (
              <AppText variant="bodySmall" color={colors.white} style={styles.subtitle}>
                {subtitle}
              </AppText>
            ) : null}
          </View>
          {right}
        </View>
        {children}
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: spacing.xl,
    paddingHorizontal: layout.screenPadding,
    borderBottomLeftRadius: radius.sheet,
    borderBottomRightRadius: radius.sheet,
  },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: spacing.lg,
  },
  wide: {
    maxWidth: layout.maxDashboardWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  titles: {
    flex: 1,
    gap: spacing.xs,
  },
  subtitle: {
    opacity: headerSubtitleOpacity,
  },
});
