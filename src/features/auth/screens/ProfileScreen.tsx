import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Avatar,
  Card,
  FormMessage,
  GradientHeader,
  HeaderIconButton,
  PrimaryButton,
  SaveBar,
  Screen,
  SecondaryButton,
  TextButton,
  TextField,
} from '@/components';
import { isDemoAccount } from '@/config/demo';
import { goBack } from '@/lib/navigation';
import { useSession } from '@/store/session';
import { spacing, useColors } from '@/theme';

import { changePassword, setProfilePhoto, updateProfile } from '../api';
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
import { pickProfilePhoto } from '../photo';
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
  const colors = useColors();
  const [draft, setDraft] = useState<ProfileDraft>(() => draftFrom(profile));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [message, setMessage] = useState<(NonNullable<Message> & { form: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const form = JSON.stringify(draft);
  const shown = message?.form === form ? message : null;

  const save = async () => {
    const next = validateProfile(draft);
    setErrors(next);
    setMessage(null);
    if (hasErrors(next)) {
      setMessage({ text: 'Please fix the highlighted fields.', tone: 'error', form });
      return;
    }
    setBusy(true);
    try {
      await updateProfile(profile, cleanProfile(draft));
      setMessage({ text: 'Profile saved.', tone: 'success', form });
    } catch (error) {
      const taken = error instanceof UsernameTakenError;
      if (taken) setErrors({ username: error.message });
      setMessage({ text: taken ? 'Please fix the highlighted fields.' : friendlyError(error), tone: 'error', form });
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
      <PhotoCard profile={profile} />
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
      </Card>
      {isDemoAccount(profile.email) ? (
        <Card>
          <AppText variant="bodySmall" color={colors.textSecondary}>
            This is a shared demo account, so its password cannot be changed. Other changes are undone when the demo resets.
          </AppText>
        </Card>
      ) : (
        <PasswordCard />
      )}
      <SignOutButton />
      <SaveBar>
        <FormMessage message={shown?.text ?? null} tone={shown?.tone} />
        <PrimaryButton label="Save details" icon="check" onPress={save} loading={busy} />
      </SaveBar>
    </Screen>
  );
}

function PhotoCard({ profile }: { profile: UserProfile }) {
  const colors = useColors();
  const [busy, setBusy] = useState<'pick' | 'remove' | null>(null);
  const [message, setMessage] = useState<Message>(null);

  const choose = async () => {
    setBusy('pick');
    setMessage(null);
    try {
      const photo = await pickProfilePhoto();
      if (photo) {
        await setProfilePhoto(profile, photo);
        setMessage({ text: 'Photo saved.', tone: 'success' });
      }
    } catch (error) {
      setMessage({ text: friendlyError(error), tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy('remove');
    setMessage(null);
    try {
      await setProfilePhoto(profile, null);
      setMessage({ text: 'Photo removed.', tone: 'success' });
    } catch (error) {
      setMessage({ text: friendlyError(error), tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.photoRow}>
        <Avatar name={profile.fullName} photo={profile.photo} size={80} />
        <View style={styles.photoText}>
          <AppText variant="h3" accessibilityRole="header">
            Profile photo
          </AppText>
          <AppText variant="bodySmall" color={colors.textSecondary}>
            Optional. Your team sees it next to your name. Without one, your initials show instead.
          </AppText>
        </View>
      </View>
      <FormMessage message={message?.text ?? null} tone={message?.tone} />
      <View style={styles.photoActions}>
        <SecondaryButton
          label={profile.photo ? 'Change photo' : 'Add photo'}
          icon="add-a-photo"
          onPress={choose}
          loading={busy === 'pick'}
          disabled={busy !== null}
          style={styles.photoAction}
        />
        {profile.photo ? (
          <TextButton
            label="Remove photo"
            icon="delete-outline"
            onPress={remove}
            loading={busy === 'remove'}
            disabled={busy !== null}
            style={styles.photoAction}
          />
        ) : null}
      </View>
    </Card>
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
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  photoText: {
    flex: 1,
    gap: spacing.xs,
  },
  photoActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  photoAction: {
    flexGrow: 1,
  },
});
