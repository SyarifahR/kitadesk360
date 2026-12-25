import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Avatar, Card, Copyright, GradientHeader, HeaderIconButton, ListRow, Screen } from '@/components';
import { isFeatureEnabled } from '@/config/features';
import { SignOutButton } from '@/features/auth/components/SignOutButton';
import { displayJobTitle } from '@/features/auth/logic';
import { listenToMyNotices } from '@/features/items/api';
import { NoticesDrawer } from '@/features/items/components/NoticesDrawer';
import { canApproveRequests, canEditOrganisation, permissionLabel } from '@/features/organisation/logic';
import { useNow } from '@/lib/useNow';
import { useSession } from '@/store/session';
import { spacing } from '@/theme';

export function MoreScreen() {
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const profile = useSession((s) => s.profile);
  const uid = useSession((s) => s.user?.uid ?? null);
  const now = useNow();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const orgId = org?.id ?? null;

  useEffect(() => {
    if (!orgId || !uid) return undefined;
    return listenToMyNotices(orgId, uid, (list) => setUnread(list.length), () => setUnread(0));
  }, [orgId, uid]);

  if (!org || !member || !profile || !uid) return null;

  return (
    <Screen
      bottomInset={false}
      header={
        <GradientHeader
          logo={false}
          title={profile.fullName}
          subtitle={`@${profile.username} · ${displayJobTitle(profile)}`}
          left={<Avatar name={profile.fullName} photo={profile.photo} size={56} tone="onDark" />}
          right={<HeaderIconButton icon="notifications-none" label="Notifications" badge={unread} onPress={() => setDrawerOpen(true)} />}
        />
      }
    >
      <NoticesDrawer
        visible={drawerOpen}
        orgId={org.id}
        uid={uid}
        timeZone={org.timeZone}
        now={now}
        onClose={() => setDrawerOpen(false)}
      />
      <Card style={styles.list}>
        <ListRow
          icon="person"
          title="Profile"
          subtitle="Name, username, job title and password"
          onPress={() => router.push('/profile')}
        />
        <ListRow
          icon="groups"
          title="Team members"
          subtitle={canApproveRequests(member.permission) ? 'Join code, requests and roles' : 'Everyone in your team'}
          onPress={() => router.push('/members')}
        />
        {isFeatureEnabled('announcements') ? (
          <ListRow
            icon="campaign"
            title="Announcements"
            subtitle="News for the whole team"
            onPress={() => router.push('/announcements')}
          />
        ) : null}
        {isFeatureEnabled('ask') ? (
          <ListRow
            icon="contact-support"
            title="Ask about the team"
            subtitle="Quick answers about work, KPIs and deals"
            onPress={() => router.push('/ask')}
          />
        ) : null}
        <ListRow
          icon="history"
          title="Change history"
          subtitle="Who changed what, and when"
          onPress={() => router.push('/history')}
        />
        <ListRow
          icon="domain"
          title="Organisation"
          subtitle={
            canEditOrganisation(member.permission)
              ? 'Name, time zone, currency and working hours'
              : `${org.name} · You are ${permissionLabel(member.permission)}`
          }
          onPress={() => router.push('/organisation')}
        />
        <ListRow
          icon="notifications-none"
          title="Notifications"
          subtitle="Choose what reaches your phone, and when"
          onPress={() => router.push('/notifications')}
        />
        <ListRow
          icon="alarm"
          title="Reminders"
          subtitle="Alerts before your own items, and what is coming up"
          onPress={() => router.push('/reminders')}
        />
        <ListRow
          icon="palette"
          title="Appearance"
          subtitle="Light or dark theme, colour and wallpaper"
          onPress={() => router.push('/appearance')}
        />
      </Card>
      <SignOutButton />
      <Copyright />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
});
