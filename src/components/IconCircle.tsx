import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import type { IconName } from './Button';

type Props = {
  icon: IconName;
  size?: number;
  color?: string;
  background?: string;
};

export function IconCircle({ icon, size = 24, color = colors.primary, background = colors.primaryLight }: Props) {
  const diameter = Math.round(size * 2);
  return (
    <View
      aria-hidden
      style={[styles.circle, { width: diameter, height: diameter, borderRadius: diameter / 2, backgroundColor: background }]}
    >
      <MaterialIcons name={icon} size={size} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
