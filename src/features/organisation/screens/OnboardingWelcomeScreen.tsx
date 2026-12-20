import { useState } from 'react';

import { Card, EmptyState, GradientHeader, Screen, SecondaryButton } from '@/components';
import { signOut } from '@/features/auth/api';
import { VerifyEmailBanner } from '@/features/auth/components/VerifyEmailBanner';
import { displayJobTitle, firstName } from '@/features/auth/logic';
import { useSession } from '@/store/session';

export function OnboardingWelcomeScreen() {
  const profile = useSession((s) => s.profile);
  const [busy, setBusy] = useState(false);

  return (
    <Screen
      header={
        <GradientHeader
          title={profile ? `Hi, ${firstName(profile.fullName)}` : 'Welcome'}
          subtitle={profile ? `@${profile.username} · ${displayJobTitle(profile)}` : undefined}
        />
      }
    >
      <VerifyEmailBanner />
      <Card>
        <EmptyState
          icon="groups"
          title="Create or join your organisation"
          message="Setting up or joining a team arrives in the next build step."
        />
      </Card>
      <SecondaryButton
        label="Sign out"
        icon="logout"
        loading={busy}
        onPress={async () => {
          setBusy(true);
          await signOut().catch(() => setBusy(false));
        }}
      />
    </Screen>
  );
}
