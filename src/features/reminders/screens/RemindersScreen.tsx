import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Linking, View } from 'react-native';

import {
  AppText,
  Card,
  FormMessage,
  GradientHeader,
  HeaderIconButton,
  IconCircle,
  ListRow,
  PrimaryButton,
  Screen,
  SecondaryButton,
  TextButton,
  type IconName,
} from '@/components';
import { typeIcons } from '@/features/items/logic';
import { goBack } from '@/lib/navigation';
import { useNow } from '@/lib/useNow';
import { useReminders } from '@/store/reminders';
import { useSession } from '@/store/session';
import { makeStyles, spacing, useColors } from '@/theme';

import { fireLabel, upcomingReminders } from '../logic';
import { reminderPlatform } from '../notifications';
import type { ExactAlarmStatus, PermissionInfo } from '../notifications.types';
import { useReminderPermission } from '../usePermission';

const SHOWN = 10;

type Status = { icon: IconName; title: string; detail: string; action?: 'ask' | 'settings' };

function describe(permission: PermissionInfo | null): Status {
  if (reminderPlatform.delivery === 'banner') {
    return {
      icon: 'web',
      title: 'Reminders show while the app is open',
      detail: 'Browsers cannot send reminders for a closed tab. Use the phone app to get them any time.',
    };
  }
  if (permission?.status === 'granted') {
    return { icon: 'notifications-active', title: 'Notifications are on', detail: 'Reminders arrive on this phone even when the app is closed.' };
  }
  if (permission == null) return { icon: 'notifications-none', title: 'Checking notifications…', detail: '' };
  return {
    icon: 'notifications-off',
    title: permission.canAskAgain ? 'Notifications are off' : 'Notifications are blocked',
    detail: permission.canAskAgain
      ? 'Allow them to get reminders on this phone. Until then they only show while the app is open.'
      : 'Turn them on in your phone settings. Until then reminders only show while the app is open.',
    action: permission.canAskAgain ? 'ask' : 'settings',
  };
}

function openSettings() {
  Linking.openSettings().catch(() => undefined);
}

export function RemindersScreen() {
  const styles = useStyles();
  const colors = useColors();
  const now = useNow();
  const timeZone = useSession((s) => s.org?.timeZone ?? 'Asia/Kuala_Lumpur');
  const reminders = useReminders((s) => s.reminders);
  const requestSync = useReminders((s) => s.requestSync);
  const { permission, request } = useReminderPermission();
  const [exact, setExact] = useState<ExactAlarmStatus>('unsupported');
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);
  const granted = permission?.status === 'granted';
  const status = describe(permission);
  const upcoming = upcomingReminders(reminders ?? [], now);

  useEffect(() => {
    const check = () => {
      reminderPlatform
        .getExactAlarms()
        .then(setExact)
        .catch(() => undefined);
    };
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, []);

  const allowExact = async () => {
    try {
      const next = await reminderPlatform.requestExactAlarms();
      setExact(next);
      if (next === 'granted') requestSync();
    } catch {
      setMessage({ text: 'Could not open the alarm setting. Look for "Alarms & reminders" in your phone settings.', tone: 'error' });
    }
  };

  const test = async () => {
    try {
      await reminderPlatform.sendTest();
      setMessage({ text: 'Test sent. It should pop up in about 5 seconds, even if you leave the app.', tone: 'success' });
    } catch {
      setMessage({ text: 'Could not send the test. Restart the app and try again.', tone: 'error' });
    }
  };

  return (
    <Screen
      header={
        <GradientHeader
          title="Reminders"
          subtitle="Only you see yours."
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack('/more')} />}
        />
      }
    >
      <Card style={styles.card}>
        <Info icon={status.icon} title={status.title} detail={status.detail} />
        {status.action === 'ask' ? (
          <PrimaryButton label="Allow notifications" icon="notifications-active" onPress={() => void request().catch(() => undefined)} />
        ) : null}
        {status.action === 'settings' ? <PrimaryButton label="Open settings" icon="settings" onPress={openSettings} /> : null}
        {granted && exact === 'denied' ? (
          <Info
            icon="alarm-off"
            title="Reminders may arrive late"
            detail='Allow "Alarms & reminders" so each one comes at its exact time.'
          >
            <TextButton label="Allow exact times" onPress={() => void allowExact()} />
          </Info>
        ) : null}
        {granted && reminderPlatform.batteryHint ? (
          <Info
            icon="battery-alert"
            title="Not arriving when the app is closed?"
            detail="Set this app's battery use to Unrestricted. On Xiaomi, Oppo and Vivo phones, also turn on Autostart."
          >
            <TextButton label="Open app settings" onPress={openSettings} />
          </Info>
        ) : null}
        {granted ? <SecondaryButton label="Send a test" icon="notifications" onPress={() => void test()} /> : null}
        <FormMessage message={message?.text ?? null} tone={message?.tone} />
      </Card>
      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          Coming up
        </AppText>
        {upcoming.length === 0 ? (
          <AppText variant="bodySmall" color={colors.textSecondary}>
            {reminders == null ? 'Loading…' : 'No reminders ahead. Open an item and choose a time under "My reminders".'}
          </AppText>
        ) : (
          upcoming
            .slice(0, SHOWN)
            .map((r) => (
              <ListRow
                key={r.fireKey}
                icon={typeIcons[r.type]}
                title={r.title}
                subtitle={`Reminds ${fireLabel(r, now, timeZone)}`}
                onPress={() => router.push({ pathname: '/item/[id]', params: { id: r.itemId } })}
              />
            ))
        )}
        {upcoming.length > SHOWN ? (
          <AppText variant="caption" color={colors.textSecondary}>
            {`+${upcoming.length - SHOWN} more`}
          </AppText>
        ) : null}
      </Card>
    </Screen>
  );
}

function Info({ icon, title, detail, children }: { icon: IconName; title: string; detail: string; children?: ReactNode }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.info}>
      <IconCircle icon={icon} size={20} />
      <View style={styles.text}>
        <AppText variant="label">{title}</AppText>
        {detail ? (
          <AppText variant="bodySmall" color={colors.textSecondary}>
            {detail}
          </AppText>
        ) : null}
        {children ? <View style={styles.link}>{children}</View> : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  card: {
    gap: spacing.md,
  },
  info: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  text: {
    flex: 1,
  },
  link: {
    alignItems: 'flex-start',
  },
}));
