import { Card, EmptyState, GradientHeader, Screen } from '@/components';
import { SignOutButton } from '@/features/auth/components/SignOutButton';
import { VerifyEmailBanner } from '@/features/auth/components/VerifyEmailBanner';
import { useSession } from '@/store/session';

import { JoinCodeCard } from '../components/JoinCodeCard';
import { JoinRequestsCard } from '../components/JoinRequestsCard';
import { MembersCard } from '../components/MembersCard';
import { canApproveRequests, canChangeJoinCode, canSeeJoinCode, permissionLabel } from '../logic';

export function TeamHomeScreen() {
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const profile = useSession((s) => s.profile);

  if (!org || !member || !profile) return null;

  return (
    <Screen
      header={
        <GradientHeader title={org.name} subtitle={`${permissionLabel(member.permission)} · @${profile.username}`} />
      }
    >
      <VerifyEmailBanner />
      {canApproveRequests(member.permission) ? <JoinRequestsCard orgId={org.id} approverUid={profile.uid} /> : null}
      {canSeeJoinCode(member.permission) ? (
        <JoinCodeCard org={org} canChange={canChangeJoinCode(member.permission)} />
      ) : null}
      <MembersCard orgId={org.id} myUid={profile.uid} />
      <Card>
        <EmptyState
          icon="event-note"
          title="Your workspace is coming"
          message="Calendar, appointments, tasks and dashboards arrive in the next build steps."
        />
      </Card>
      <SignOutButton />
    </Screen>
  );
}
