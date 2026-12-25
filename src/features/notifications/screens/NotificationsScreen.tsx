import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';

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
  SwitchRow,
  TimeField,
  type IconName,
} from '@/components';
import { isDemoAccount } from '@/config/demo';
import { isFeatureEnabled } from '@/config/features';
import { friendlyError } from '@/features/auth/logic';
import type { PermissionInfo } from '@/features/reminders/notifications.types';
import { useReminderPermission } from '@/features/reminders/usePermission';
import { goBack } from '@/lib/navigation';
import { usePush } from '@/store/push';
import { useSession } from '@/store/session';
import { makeStyles, spacing, useColors } from '@/theme';

import { listenToMyNotifySettings, saveMyNotifySettings, sendTestPush } from '../api';
import { ChoiceCard } from '../components/ChoiceCard';
import { pushDevice } from '../device';
import type { PushToken } from '../device.types';
import type { CommentChoice, NotifySettings } from '../logic';

const commentLabels: Record<CommentChoice, { title: string; detail: string }> = {
  all: { title: 'All comments', detail: 'Every new comment on items you are involved in.' },
  mentions: { title: 'Only when someone mentions me', detail: 'Only comments with your @username.' },
  off: { title: 'None', detail: 'No comments on your phone. Mentions still show in the bell.' },
};

const directLabels: typeof commentLabels = {
  all: { title: 'All direct messages', detail: 'Every message someone sends only to you.' },
  mentions: { title: 'Only when they mention me', detail: 'Only direct messages with your @username.' },
  off: { title: 'None', detail: 'The Chat tab still shows how many are new.' },
};

const teamLabels: typeof commentLabels = {
  all: { title: 'All team messages', detail: 'Every new message in the team channel.' },
  mentions: { title: 'Only when someone mentions me', detail: 'Only team messages with your @username.' },
  off: { title: 'None', detail: 'The Chat tab still shows how many are new.' },
};

type Status = { icon: IconName; title: string; detail: string; action?: 'ask' | 'settings' | 'test' };

export function describePhone(permission: PermissionInfo | null, device: PushToken['status'] | null, demo: boolean): Status {
  if (!pushDevice.receives) {
    return {
      icon: 'phone-android',
      title: 'These choices are for your phone',
      detail: 'Sign in to the Android app to get notifications there. In the browser, look for new ones under the bell in More.',
    };
  }
  if (demo) {
    return {
      icon: 'notifications-off',
      title: 'Not sent to demo accounts',
      detail: 'You can try the choices below, but phone notifications need your own account.',
    };
  }
  if (permission == null) return { icon: 'notifications-none', title: 'Checking notifications…', detail: '' };
  if (permission.status !== 'granted') {
    return permission.canAskAgain
      ? { icon: 'notifications-off', title: 'Notifications are off', detail: 'Allow them to hear about messages and changes on this phone.', action: 'ask' }
      : { icon: 'notifications-off', title: 'Notifications are blocked', detail: 'Turn them on in your phone settings.', action: 'settings' };
  }
  if (device === 'ready') {
    return { icon: 'notifications-active', title: 'This phone gets notifications', detail: 'They arrive even when the app is closed.', action: 'test' };
  }
  if (device === 'expoGo') {
    return { icon: 'notifications-off', title: 'Not available in Expo Go', detail: 'Install the KitaDesk360 app to get notifications from your team.' };
  }
  if (device === 'unavailable') {
    return { icon: 'cloud-off', title: 'This phone is not connected yet', detail: 'Check your internet, then close and reopen the app.' };
  }
  return { icon: 'notifications-none', title: 'Connecting this phone…', detail: '' };
}

export function NotificationsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const orgId = useSession((s) => s.org?.id ?? null);
  const uid = useSession((s) => s.user?.uid ?? null);
  const demo = useSession((s) => isDemoAccount(s.user?.email));
  const device = usePush((s) => s.device);
  const token = usePush((s) => s.registered?.token ?? null);
  const { permission, request } = useReminderPermission();
  const [settings, setSettings] = useState<NotifySettings | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const status = describePhone(permission, device, demo);

  useEffect(() => {
    if (!orgId || !uid) return undefined;
    return listenToMyNotifySettings(
      orgId,
      uid,
      (record) => setSettings(record.settings),
      () => setSaveError('Could not load your choices. Check your connection and open this page again.'),
    );
  }, [orgId, uid]);

  if (!orgId || !uid) return null;

  const change = async (patch: Partial<NotifySettings>) => {
    if (!settings) return;
    const before = settings;
    setSettings({ ...settings, ...patch });
    setSaveError(null);
    try {
      await saveMyNotifySettings(orgId, uid, patch);
    } catch (error) {
      setSettings(before);
      setSaveError(friendlyError(error));
    }
  };

  const test = async () => {
    if (!token) return;
    try {
      await sendTestPush(token);
      setMessage({ text: 'Test sent. It should arrive in a few seconds, even if you leave the app.', tone: 'success' });
    } catch {
      setMessage({ text: 'Could not send the test. Check your connection.', tone: 'error' });
    }
  };

  return (
    <Screen
      header={
        <GradientHeader
          title="Notifications"
          subtitle="Choose what reaches your phone."
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack('/more')} />}
        />
      }
    >
      <Card style={styles.card}>
        <View style={styles.info}>
          <IconCircle icon={status.icon} size={20} />
          <View style={styles.text}>
            <AppText variant="label">{status.title}</AppText>
            {status.detail ? (
              <AppText variant="bodySmall" color={colors.textSecondary}>
                {status.detail}
              </AppText>
            ) : null}
          </View>
        </View>
        {status.action === 'ask' ? (
          <PrimaryButton label="Allow notifications" icon="notifications-active" onPress={() => void request().catch(() => undefined)} />
        ) : null}
        {status.action === 'settings' ? (
          <PrimaryButton label="Open settings" icon="settings" onPress={() => void Linking.openSettings().catch(() => undefined)} />
        ) : null}
        {status.action === 'test' && token ? <SecondaryButton label="Send a test" icon="notifications" onPress={() => void test()} /> : null}
        <FormMessage message={message?.text ?? null} tone={message?.tone} />
      </Card>

      <FormMessage message={saveError} />

      {settings ? (
        <>
          <ChoiceCard title="Comments" value={settings.comments} labels={commentLabels} onChange={(comments) => void change({ comments })} />
          {isFeatureEnabled('teamChat') ? (
            <>
              <ChoiceCard title="Direct messages" value={settings.direct} labels={directLabels} onChange={(direct) => void change({ direct })} />
              <ChoiceCard title="Team channel" value={settings.teamChat} labels={teamLabels} onChange={(teamChat) => void change({ teamChat })} />
            </>
          ) : null}
          {isFeatureEnabled('announcements') ? (
            <Card style={styles.card}>
              <AppText variant="h3" accessibilityRole="header">
                Announcements
              </AppText>
              <SwitchRow
                title="New announcements"
                subtitle="Your Owner or a Leader posts news for the team. It always shows on Home."
                value={settings.announcements}
                onChange={(announcements) => void change({ announcements })}
              />
            </Card>
          ) : null}

          <Card style={styles.card}>
            <AppText variant="h3" accessibilityRole="header">
              Work updates
            </AppText>
            <SwitchRow
              title="New requests"
              subtitle="Someone asks you to take on an item, or sends a claim to approve."
              value={settings.assignments}
              onChange={(assignments) => void change({ assignments })}
            />
            <SwitchRow
              title="Answers to my requests"
              subtitle="Someone accepts, sends feedback first, or answers your claim."
              value={settings.answers}
              onChange={(answers) => void change({ answers })}
            />
            <SwitchRow
              title="Date and time changes"
              subtitle="An item you are involved in moves."
              value={settings.timeChanges}
              onChange={(timeChanges) => void change({ timeChanges })}
            />
            <AppText variant="caption" color={colors.textSecondary}>
              These always stay in the bell, even when they are off here.
            </AppText>
          </Card>

          <Card style={styles.card}>
            <AppText variant="h3" accessibilityRole="header">
              Quiet and private
            </AppText>
            <SwitchRow
              title="Quiet hours"
              subtitle="Nothing from your team reaches your phone between these times. Your own reminders still do."
              value={settings.quietOn}
              onChange={(quietOn) => void change({ quietOn })}
            />
            {settings.quietOn ? (
              <View style={styles.times}>
                <View style={styles.text}>
                  <TimeField compact label="From" value={settings.quietStart} onChange={(quietStart) => void change({ quietStart })} />
                </View>
                <View style={styles.text}>
                  <TimeField
                    compact
                    label="Until"
                    value={settings.quietEnd}
                    onChange={(quietEnd) => void change({ quietEnd })}
                    error={settings.quietStart === settings.quietEnd ? 'Pick a different time.' : undefined}
                  />
                </View>
              </View>
            ) : null}
            <SwitchRow
              title="Show names and messages"
              subtitle="When off, the notification only says that something is new."
              value={settings.showText}
              onChange={(showText) => void change({ showText })}
            />
          </Card>

          <Card style={styles.list}>
            <ListRow
              icon="alarm"
              title="My reminders"
              subtitle="Alerts before your own items start"
              onPress={() => router.push('/reminders')}
            />
          </Card>
        </>
      ) : saveError ? null : (
        <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading your choices" />
      )}
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  card: {
    gap: spacing.md,
  },
  list: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  info: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  text: {
    flex: 1,
  },
  times: {
    flexDirection: 'row',
    gap: spacing.md,
  },
}));
