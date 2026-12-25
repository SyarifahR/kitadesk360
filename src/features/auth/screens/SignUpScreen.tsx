import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, FormMessage, GradientHeader, PrimaryButton, SaveBar, Screen, TextButton, TextField } from '@/components';
import { useSession } from '@/store/session';
import { spacing, useColors } from '@/theme';

import { createAccount, createProfile, sendVerification } from '../api';
import { ProfileFields } from '../components/ProfileFields';
import {
  cleanProfile,
  friendlyError,
  hasErrors,
  LIMITS,
  UsernameTakenError,
  validateEmail,
  validatePassword,
  validateProfile,
  type ProfileDraft,
  type ProfileErrors,
} from '../logic';
import { backToSignIn } from '../navigation';

const emptyDraft: ProfileDraft = { fullName: '', username: '', jobTitle: null, jobTitleOther: '' };

export function SignUpScreen() {
  const colors = useColors();
  const beginSignUp = useSession((s) => s.beginSignUp);
  const endSignUp = useSession((s) => s.endSignUp);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [draft, setDraft] = useState<ProfileDraft>(emptyDraft);
  const [errors, setErrors] = useState<ProfileErrors & { email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const next = {
      ...validateProfile(draft),
      email: validateEmail(email) ?? undefined,
      password: validatePassword(password) ?? undefined,
    };
    setErrors(next);
    if (hasErrors(next)) {
      setFormError('Please fix the highlighted fields.');
      return;
    }

    setBusy(true);
    setFormError(null);
    beginSignUp();

    try {
      await createAccount(email, password);
    } catch (error) {
      endSignUp(null);
      setFormError(friendlyError(error));
      setBusy(false);
      return;
    }

    sendVerification().catch(() => undefined);

    try {
      await createProfile(cleanProfile(draft));
      endSignUp(null);
    } catch (error) {
      const taken = error instanceof UsernameTakenError;
      endSignUp({
        draft,
        errors: taken ? { username: friendlyError(error) } : {},
        message: taken
          ? 'Your account was created, but that username is taken. Choose another to finish.'
          : `Your account was created, but your profile was not saved. ${friendlyError(error)}`,
      });
    }
  };

  return (
    <Screen
      header={<GradientHeader title="Create your account" subtitle="Join your sales team on KitaDesk360." />}
    >
      <Card style={styles.form}>
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          maxLength={LIMITS.emailMax}
          error={errors.email}
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          password
          autoComplete="new-password"
          textContentType="newPassword"
          maxLength={LIMITS.passwordMax}
          helper="At least 8 characters, with a letter and a number."
          error={errors.password}
        />
        <ProfileFields draft={draft} errors={errors} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
        <AppText variant="caption" color={colors.textSecondary} align="center">
          We will email you a link to verify your address. If it is not in your inbox, check your spam folder.
        </AppText>
      </Card>

      <View style={styles.footer}>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          Already have an account?
        </AppText>
        <TextButton label="Sign in" onPress={backToSignIn} />
      </View>
      <SaveBar>
        <FormMessage message={formError} />
        <PrimaryButton label="Create account" onPress={submit} loading={busy} />
      </SaveBar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
