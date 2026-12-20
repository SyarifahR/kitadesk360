import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { AppText, IconCircle, type IconName } from '@/components';
import { makeStyles, radius, spacing, useColors } from '@/theme';

type Props = {
  icon: IconName;
  title: string;
  description: string;
  onPress: () => void;
};

export function OptionCard({ icon, title, description, onPress }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <IconCircle icon={icon} />
      <View style={styles.text}>
        <AppText variant="h3">{title}</AppText>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          {description}
        </AppText>
      </View>
      <MaterialIcons name="chevron-right" size={24} color={colors.textSecondary} aria-hidden />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.lg,
    boxShadow: `0 4px 16px ${colors.shadow}`,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  text: {
    flex: 1,
    gap: spacing.xs,
  },
}));
