import { useState } from 'react';

import { Card, EmptyState, FormMessage, GradientHeader, Screen } from '@/components';
import { SignOutButton } from '@/features/auth/components/SignOutButton';
import { friendlyError } from '@/features/auth/logic';
import { useSession } from '@/store/session';

import { leaveEndedMembership } from '../api';

export function RemovedScreen() {
  const uid = useSession((s) => s.user?.uid ?? null);
  const [message, setMessage] = useState<string | null>(null);

  const startAgain = async () => {
    if (!uid) return;
    setMessage(null);
    try {
      await leaveEndedMembership(uid);
    } catch (e) {
      setMessage(friendlyError(e));
    }
  };

  return (
    <Screen header={<GradientHeader title="Not in a team" subtitle="Your access to this organisation has ended." />}>
      <Card>
        <EmptyState
          icon="person-off"
          title="You are no longer a member"
          message="The Owner or a Manager removed you from the organisation. You can join another team with a code."
          actionLabel="Join another team"
          onAction={startAgain}
        />
        <FormMessage message={message} />
      </Card>
      <SignOutButton />
    </Screen>
  );
}
