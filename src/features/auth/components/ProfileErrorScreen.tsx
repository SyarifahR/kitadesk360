import { useState } from 'react';

import { Card, EmptyState, GradientHeader, Screen, SecondaryButton } from '@/components';
import { useSession } from '@/store/session';

import { signOut } from '../api';

export function ProfileErrorScreen() {
  const retry = useSession((s) => s.retry);
  const [busy, setBusy] = useState(false);

  return (
    <Screen header={<GradientHeader title="Something went wrong" subtitle="We could not load your profile." />}>
      <Card>
        <EmptyState
          icon="cloud-off"
          title="Your profile did not load"
          message="Check your internet connection, then try again."
          actionLabel="Try again"
          onAction={retry}
        />
      </Card>
      <SecondaryButton
        label="Sign out"
        icon="logout"
        loading={busy}
        onPress={async () => {
          setBusy(true);
          await signOut().finally(() => setBusy(false));
        }}
      />
    </Screen>
  );
}
