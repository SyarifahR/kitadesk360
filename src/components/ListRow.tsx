import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import type { IconName } from './Button';
import { IconCircle } from './IconCircle';

type Props = {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress: () => void;
};

export function ListRow({ icon, title, subtitle, onPress }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <IconCircle icon={icon} size={20} />
      <View style={styles.text}>
        <AppText variant="label">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" color={colors.textSecondary}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <MaterialIcons name="chevron-right" size={24} color={colors.textSecondary} aria-hidden />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  text: {
    flex: 1,
    gap: 2,
  },
}));
