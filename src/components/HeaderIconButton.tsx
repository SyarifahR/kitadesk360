import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { layout, makeStyles, radius, useColors } from '@/theme';

import { AppText } from './AppText';
import type { IconName } from './Button';

type Props = {
  icon: IconName;
  label: string;
  onPress: () => void;
  badge?: number;
};

export function HeaderIconButton({ icon, label, onPress, badge = 0 }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={badge > 0 ? `${label}, ${badge} unread` : label}
      hitSlop={4}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <MaterialIcons name={icon} size={24} color={colors.white} />
      {badge > 0 ? (
        <View style={styles.badge}>
          <AppText variant="caption" color={colors.gradientStart} maxFontSizeMultiplier={1} style={styles.badgeText}>
            {badge > 99 ? '99+' : badge}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  button: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -12,
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
  },
  pressed: {
    backgroundColor: colors.onNavyPressed,
  },
}));
