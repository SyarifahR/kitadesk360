import { MaterialIcons } from '@expo/vector-icons';
import { Pressable } from 'react-native';

import { layout, useColors } from '@/theme';

import type { IconName } from './Button';

export function RoundAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: layout.minTouchTarget,
        height: layout.minTouchTarget,
        borderRadius: layout.minTouchTarget / 2,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
        borderColor: colors.primary,
        backgroundColor: pressed ? colors.primaryLight : colors.surface,
      })}
    >
      <MaterialIcons name={icon} size={20} color={colors.primary} aria-hidden />
    </Pressable>
  );
}
