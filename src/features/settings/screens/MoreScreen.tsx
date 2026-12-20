import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Avatar, Card, GradientHeader, ListRow, Screen } from '@/components';
import { SignOutButton } from '@/features/auth/components/SignOutButton';
import { displayJobTitle } from '@/features/auth/logic';
import { canApproveRequests, canEditOrganisation, permissionLabel } from '@/features/organisation/logic';
import { useSession } from '@/store/session';
import { spacing } from '@/theme';

export function MoreScreen() {
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const profile = useSession((s) => s.profile);

  if (!org || !member || !profile) return null;

  return (
    <Screen
      bottomInset={false}
      header={
        <GradientHeader
          logo={false}
          title={profile.fullName}
          subtitle={`@${profile.username} · ${displayJobTitle(profile)}`}
          left={<Avatar name={profile.fullName} photo={profile.photo} size={56} tone="onDark" />}
        />
      }
    >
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
          icon="palette"
          title="Appearance"
          subtitle="Light or dark theme, accent colour and background"
          onPress={() => router.push('/appearance')}
        />
      </Card>
      <SignOutButton />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
});
