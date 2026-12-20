import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppText, Card, FormMessage, GradientHeader, PrimaryButton, Screen, TextButton, TextField } from '@/components';
import { spacing, useColors } from '@/theme';

import { requestPasswordReset } from '../api';
import { friendlyError, validateEmail } from '../logic';
import { backToSignIn } from '../navigation';

const SENT_MESSAGE =
  'If an account exists for that email, we have sent a link to reset your password. Check your inbox and spam folder.';

export function ForgotPasswordScreen() {
  const colors = useColors();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const emailError = validateEmail(email) ?? undefined;
    setError(emailError);
    if (emailError) return;

    setBusy(true);
    setMessage(null);
    try {
      await requestPasswordReset(email);
      setMessage({ text: SENT_MESSAGE, tone: 'success' });
    } catch (err) {
      const code = typeof err === 'object' && err && 'code' in err ? err.code : null;
      setMessage(
        code === 'auth/user-not-found'
          ? { text: SENT_MESSAGE, tone: 'success' }
          : { text: friendlyError(err), tone: 'error' },
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen header={<GradientHeader title="Reset your password" subtitle="We will email you a reset link." />}>
      <Card style={styles.form}>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          Enter the email you use for KitaDesk360.
        </AppText>
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={submit}
          error={error}
        />
        <FormMessage message={message?.text ?? null} tone={message?.tone} />
        <PrimaryButton label="Send reset link" onPress={submit} loading={busy} />
        <TextButton label="Back to sign in" icon="arrow-back" onPress={backToSignIn} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
});
