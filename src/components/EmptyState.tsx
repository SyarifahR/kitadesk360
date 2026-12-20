import { StyleSheet, View } from 'react-native';

import { spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { PrimaryButton, type IconName } from './Button';
import { IconCircle } from './IconCircle';

type Props = {
  icon: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ icon, title, message, actionLabel, onAction }: Props) {
  const colors = useColors();
  return (
    <View style={styles.container}>
      <IconCircle icon={icon} size={36} />
      <AppText variant="h3" align="center" accessibilityRole="header">
        {title}
      </AppText>
      {message ? (
        <AppText variant="bodySmall" color={colors.textSecondary} align="center">
          {message}
        </AppText>
      ) : null}
      {actionLabel && onAction ? <PrimaryButton label={actionLabel} onPress={onAction} style={styles.action} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  action: {
    marginTop: spacing.sm,
    alignSelf: 'center',
  },
});
