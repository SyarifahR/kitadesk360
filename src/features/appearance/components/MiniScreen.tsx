import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Backdrop } from '@/components';
import { spacing, type Backdrop as BackdropStyle, type ThemeColors } from '@/theme';

type Props = { colors: ThemeColors; backdrop: BackdropStyle; height: number };

export function MiniScreen({ colors, backdrop, height }: Props) {
  const card = { backgroundColor: colors.surface, borderColor: colors.border };
  return (
    <View style={[styles.screen, { height, backgroundColor: colors.background }]} aria-hidden>
      <Backdrop style={backdrop} colors={colors} scale={0.3} />
      <LinearGradient colors={[colors.gradientStart, colors.gradientEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header} />
      <View style={styles.body}>
        <View style={[styles.card, card]}>
          <View style={[styles.line, { backgroundColor: colors.textPrimary }]} />
        </View>
        <View style={[styles.button, { backgroundColor: colors.primary }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  header: { height: 18 },
  body: { padding: spacing.sm, gap: 6 },
  card: { height: 22, borderRadius: 6, borderWidth: 1, justifyContent: 'center', paddingHorizontal: 6 },
  line: { width: '55%', height: 4, borderRadius: 2 },
  button: { width: '40%', height: 10, borderRadius: 5 },
});
