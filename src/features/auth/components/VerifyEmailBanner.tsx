import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, FormMessage, IconCircle, TextButton } from '@/components';
import { isDemoAccount } from '@/config/demo';
import { useSession } from '@/store/session';
import { spacing, useColors } from '@/theme';

import { refreshEmailVerified, sendVerification } from '../api';
import { friendlyError } from '../logic';

export function VerifyEmailBanner() {
  const colors = useColors();
  const user = useSession((s) => s.user);
  const setEmailVerified = useSession((s) => s.setEmailVerified);
  const [busy, setBusy] = useState<'resend' | 'check' | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' | 'info' } | null>(null);

  if (!user || user.emailVerified || isDemoAccount(user.email)) return null;

  const resend = async () => {
    setBusy('resend');
    setMessage(null);
    try {
      await sendVerification();
      setMessage({ text: 'We sent a new verification email.', tone: 'success' });
    } catch (error) {
      setMessage({ text: friendlyError(error), tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const check = async () => {
    setBusy('check');
    setMessage(null);
    try {
      const verified = await refreshEmailVerified();
      setEmailVerified(verified);
      if (!verified) setMessage({ text: 'Not verified yet. Open the link in the email, then try again.', tone: 'info' });
    } catch (error) {
      setMessage({ text: friendlyError(error), tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <IconCircle icon="mark-email-unread" color={colors.warningText} background={colors.warningTint} />
        <View style={styles.text}>
          <AppText variant="h3">Please verify your email</AppText>
          <AppText variant="bodySmall" color={colors.textSecondary}>
            We sent a link to {user.email}. Check your inbox and spam folder.
          </AppText>
        </View>
      </View>
      <FormMessage message={message?.text ?? null} tone={message?.tone} />
      <View style={styles.actions}>
        <TextButton label="Resend email" onPress={resend} loading={busy === 'resend'} disabled={busy !== null} />
        <TextButton label="I've verified it" onPress={check} loading={busy === 'check'} disabled={busy !== null} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'flex-start',
  },
  text: {
    flex: 1,
    gap: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
