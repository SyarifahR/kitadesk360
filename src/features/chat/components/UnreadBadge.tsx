import { View } from 'react-native';

import { AppText } from '@/components';
import { makeStyles, radius, useColors } from '@/theme';

import { badgeText } from '../logic';

export function UnreadBadge({ count }: { count: number }) {
  const colors = useColors();
  const styles = useStyles();
  if (count <= 0) return null;
  return (
    <View style={styles.badge} aria-hidden>
      <AppText variant="caption" color={colors.textOnPrimary} maxFontSizeMultiplier={1} style={styles.text}>
        {badgeText(count)}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  text: {
    fontSize: 12,
    lineHeight: 16,
  },
}));
