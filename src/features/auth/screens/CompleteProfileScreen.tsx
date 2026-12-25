import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Card, FormMessage, GradientHeader, PrimaryButton, SaveBar, Screen, TextButton } from '@/components';
import { useSession } from '@/store/session';
import { spacing } from '@/theme';

import { createProfile, signOut } from '../api';
import { ProfileFields } from '../components/ProfileFields';
import {
  cleanProfile,
  friendlyError,
  hasErrors,
  UsernameTakenError,
  validateProfile,
  type ProfileDraft,
  type ProfileErrors,
} from '../logic';

const emptyDraft: ProfileDraft = { fullName: '', username: '', jobTitle: null, jobTitleOther: '' };

export function CompleteProfileScreen() {
  const email = useSession((s) => s.user?.email ?? '');
  const pending = useSession((s) => s.pendingProfile);
  const clearPendingProfile = useSession((s) => s.clearPendingProfile);
  const [draft, setDraft] = useState<ProfileDraft>(pending?.draft ?? emptyDraft);
  const [errors, setErrors] = useState<ProfileErrors>(pending?.errors ?? {});
  const [formError, setFormError] = useState<string | null>(pending?.message ?? null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const next = validateProfile(draft);
    setErrors(next);
    if (hasErrors(next)) {
      setFormError('Please fix the highlighted fields.');
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      await createProfile(cleanProfile(draft));
      clearPendingProfile();
    } catch (error) {
      if (error instanceof UsernameTakenError) {
        setErrors({ username: friendlyError(error) });
        setFormError('Please fix the highlighted fields.');
      } else {
        setFormError(friendlyError(error));
      }
      setBusy(false);
    }
  };

  return (
    <Screen
      header={<GradientHeader title="Finish your profile" subtitle={email ? `Signed in as ${email}` : undefined} />}
    >
      <Card style={styles.form}>
        <ProfileFields draft={draft} errors={errors} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
        <TextButton label="Sign out" icon="logout" onPress={() => signOut()} disabled={busy} />
      </Card>
      <SaveBar>
        <FormMessage message={formError} tone={pending && formError === pending.message ? 'info' : 'error'} />
        <PrimaryButton label="Save profile" icon="check" onPress={submit} loading={busy} />
      </SaveBar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
});
