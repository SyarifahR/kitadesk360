import { router } from 'expo-router';

import { Card, EmptyState, GradientHeader, Screen } from '@/components';
import { VerifyEmailBanner } from '@/features/auth/components/VerifyEmailBanner';
import { firstName } from '@/features/auth/logic';
import { NoticesCard } from '@/features/items/components/NoticesCard';
import { JoinRequestsCard } from '@/features/organisation/components/JoinRequestsCard';
import { canApproveRequests, permissionLabel } from '@/features/organisation/logic';
import { useSession } from '@/store/session';

export function HomeScreen() {
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const profile = useSession((s) => s.profile);

  if (!org || !member || !profile) return null;

  return (
    <Screen
      bottomInset={false}
      header={
        <GradientHeader
          title={`Hi, ${firstName(profile.fullName)}`}
          subtitle={`${org.name} · ${permissionLabel(member.permission)}`}
        />
      }
    >
      <VerifyEmailBanner />
      <NoticesCard orgId={org.id} uid={profile.uid} />
      {canApproveRequests(member.permission) ? (
        <JoinRequestsCard orgId={org.id} approverUid={profile.uid} hideWhenEmpty />
      ) : null}
      <Card>
        <EmptyState
          icon="dashboard"
          title="Your dashboard is coming"
          message="Today's agenda, your priority list and the team overview arrive in a later build step."
          actionLabel="See your team"
          onAction={() => router.push('/members')}
        />
      </Card>
    </Screen>
  );
}
