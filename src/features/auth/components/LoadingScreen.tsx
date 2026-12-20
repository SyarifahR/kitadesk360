import { ActivityIndicator, View } from 'react-native';

import { LogoMark } from '@/components';
import { makeStyles, spacing, useColors } from '@/theme';

export function LoadingScreen() {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.root} accessible accessibilityLabel="Loading KitaDesk360" accessibilityRole="progressbar">
      <LogoMark size={120} />
      <ActivityIndicator color={colors.white} size="large" />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.navy900,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
  },
}));
