import { MaterialIcons } from '@expo/vector-icons';
import { Pressable } from 'react-native';

import { layout, makeStyles, radius, useColors } from '@/theme';

import type { IconName } from './Button';

type Props = {
  icon: IconName;
  label: string;
  onPress: () => void;
};

export function HeaderIconButton({ icon, label, onPress }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <MaterialIcons name={icon} size={24} color={colors.white} />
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
  pressed: {
    backgroundColor: colors.onNavyPressed,
  },
}));
