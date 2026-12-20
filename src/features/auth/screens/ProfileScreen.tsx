import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Card,
  FormMessage,
  GradientHeader,
  HeaderIconButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
  TextField,
} from '@/components';
import { goBack } from '@/lib/navigation';
import { useSession } from '@/store/session';
import { colors, spacing } from '@/theme';

import { changePassword, updateProfile } from '../api';
import { ProfileFields } from '../components/ProfileFields';
import { SignOutButton } from '../components/SignOutButton';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import {
  cleanProfile,
  friendlyError,
  hasErrors,
  LIMITS,
  passwordChangeError,
  UsernameTakenError,
  validatePasswordChange,
  validateProfile,
  type PasswordChangeErrors,
  type ProfileDraft,
  type ProfileErrors,
} from '../logic';
import type { UserProfile } from '../profile';

type Message = { text: string; tone: 'success' | 'error' } | null;

function draftFrom(profile: UserProfile): ProfileDraft {
  return {
    fullName: profile.fullName,
    username: profile.username,
    jobTitle: profile.jobTitle,
    jobTitleOther: profile.jobTitleOther ?? '',
  };
}

export function ProfileScreen() {
  const profile = useSession((s) => s.profile);
  if (!profile) return null;
  return <ProfileForm profile={profile} />;
}

function ProfileForm({ profile }: { profile: UserProfile }) {
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFrom(profile));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const next = validateProfile(draft);
    setErrors(next);
    setMessage(null);
    if (hasErrors(next)) return;
    setBusy(true);
    try {
      await updateProfile(profile, cleanProfile(draft));
      setMessage({ text: 'Profile saved.', tone: 'success' });
    } catch (error) {
      if (error instanceof UsernameTakenError) setErrors({ username: error.message });
      else setMessage({ text: friendlyError(error), tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      header={
        <GradientHeader
          title="Profile"
          subtitle="How your team sees you."
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack('/more')} />}
        />
      }
    >
      <VerifyEmailBanner />
      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          Your details
        </AppText>
        <View style={styles.email}>
          <AppText variant="label">Email</AppText>
          <AppText variant="body" color={colors.textSecondary}>
            {profile.email}
          </AppText>
        </View>
        <ProfileFields draft={draft} errors={errors} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
        <FormMessage message={message?.text ?? null} tone={message?.tone} />
        <PrimaryButton label="Save changes" icon="check" onPress={save} loading={busy} />
      </Card>
      <PasswordCard />
      <SignOutButton />
    </Screen>
  );
}

function PasswordCard() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<PasswordChangeErrors>({});
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const problems = validatePasswordChange(current, next, confirm);
    setErrors(problems);
    setMessage(null);
    if (hasErrors(problems)) return;
    setBusy(true);
    try {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setMessage({ text: 'Password changed.', tone: 'success' });
    } catch (error) {
      const text = passwordChangeError(error);
      if (text === 'Your current password is not correct.') setErrors({ current: text });
      else setMessage({ text, tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <AppText variant="h3" accessibilityRole="header">
        Change password
      </AppText>
      <TextField
        label="Current password"
        value={current}
        onChangeText={setCurrent}
        password
        autoComplete="current-password"
        textContentType="password"
        maxLength={LIMITS.passwordMax}
        error={errors.current}
      />
      <TextField
        label="New password"
        value={next}
        onChangeText={setNext}
        password
        autoComplete="new-password"
        textContentType="newPassword"
        maxLength={LIMITS.passwordMax}
        helper="At least 8 characters, with a letter and a number."
        error={errors.next}
      />
      <TextField
        label="Confirm new password"
        value={confirm}
        onChangeText={setConfirm}
        password
        autoComplete="new-password"
        textContentType="newPassword"
        maxLength={LIMITS.passwordMax}
        error={errors.confirm}
      />
      <FormMessage message={message?.text ?? null} tone={message?.tone} />
      <SecondaryButton label="Change password" icon="lock" onPress={submit} loading={busy} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
  },
  email: {
    gap: spacing.xs,
  },
});
