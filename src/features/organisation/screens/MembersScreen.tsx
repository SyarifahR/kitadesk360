import { GradientHeader, HeaderIconButton, Screen } from '@/components';
import { goBack } from '@/lib/navigation';
import { useSession } from '@/store/session';

import { JoinCodeCard } from '../components/JoinCodeCard';
import { JoinRequestsCard } from '../components/JoinRequestsCard';
import { MembersCard } from '../components/MembersCard';
import { canApproveRequests, canChangeJoinCode, canSeeJoinCode } from '../logic';

export function MembersScreen() {
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);

  if (!org || !member || !uid) return null;

  return (
    <Screen
      header={
        <GradientHeader
          title="Team members"
          subtitle={org.name}
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack('/more')} />}
        />
      }
    >
      {canApproveRequests(member.permission) ? <JoinRequestsCard orgId={org.id} approverUid={uid} /> : null}
      <MembersCard orgId={org.id} myUid={uid} actor={member.permission} />
      {canSeeJoinCode(member.permission) ? (
        <JoinCodeCard org={org} canChange={canChangeJoinCode(member.permission)} />
      ) : null}
    </Screen>
  );
}
