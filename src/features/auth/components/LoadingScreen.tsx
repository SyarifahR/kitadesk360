import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { LogoMark } from '@/components';
import { colors, spacing } from '@/theme';

export function LoadingScreen() {
  return (
    <View style={styles.root} accessible accessibilityLabel="Loading KitaDesk360" accessibilityRole="progressbar">
      <LogoMark size={120} />
      <ActivityIndicator color={colors.white} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.navy900,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
  },
});
