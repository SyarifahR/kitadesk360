import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText, TextButton } from '@/components';
import { useReminders } from '@/store/reminders';
import { makeStyles, spacing, useColors } from '@/theme';

import { reminderPlatform } from '../notifications';

export function ReminderHint() {
  const colors = useColors();
  const styles = useStyles();
  const status = useReminders((s) => s.permission?.status ?? null);
  if (reminderPlatform.delivery !== 'system' || status == null || status === 'granted') return null;
  return (
    <View style={styles.row}>
      <AppText variant="caption" color={colors.textSecondary} style={styles.text}>
        Notifications are off, so reminders only show while the app is open.
      </AppText>
      <TextButton label="Turn on" onPress={() => router.push('/reminders')} />
    </View>
  );
}

const useStyles = makeStyles(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  text: {
    flex: 1,
  },
}));
