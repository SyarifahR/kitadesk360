import { useState } from 'react';

import { SecondaryButton } from '@/components';

import { signOut } from '../api';

export function SignOutButton() {
  const [busy, setBusy] = useState(false);
  return (
    <SecondaryButton
      label="Sign out"
      icon="logout"
      loading={busy}
      onPress={async () => {
        setBusy(true);
        await signOut().catch(() => setBusy(false));
      }}
    />
  );
}
