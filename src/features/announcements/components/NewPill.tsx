import { View } from 'react-native';

import { AppText } from '@/components';
import { makeStyles, radius, spacing, useColors } from '@/theme';

export function NewPill() {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.pill}>
      <AppText variant="caption" color={colors.textOnPrimary}>
        New
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  pill: {
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
}));
