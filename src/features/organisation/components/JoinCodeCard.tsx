import { setStringAsync } from 'expo-clipboard';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Card, FormMessage, PrimaryButton, SecondaryButton, TextButton } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { regenerateJoinCode } from '../api';
import type { Organisation } from '../model';

type Props = {
  org: Organisation;
  canChange: boolean;
};

export function JoinCodeCard({ org, canChange }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const copy = async () => {
    try {
      await setStringAsync(org.joinCode);
      setMessage({ text: 'Code copied.', tone: 'success' });
    } catch {
      setMessage({ text: 'Could not copy. Select the code and copy it instead.', tone: 'error' });
    }
  };

  const regenerate = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await regenerateJoinCode(org.id, org.joinCode, org.name);
      setMessage({ text: 'New code ready. The old code no longer works.', tone: 'success' });
      setConfirming(false);
    } catch (e) {
      setMessage({ text: friendlyError(e), tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <AppText variant="h3" accessibilityRole="header">
        Join code
      </AppText>
      <View style={styles.codeBox}>
        <AppText variant="h1" color={colors.primary} style={styles.code} selectable accessibilityLabel={`Join code ${org.joinCode.split('').join(' ')}`}>
          {org.joinCode}
        </AppText>
      </View>
      <AppText variant="bodySmall" color={colors.textSecondary}>
        Share this code with your team. Each person sends a request, and you approve it here.
      </AppText>
      <FormMessage message={message?.text ?? null} tone={message?.tone} />
      {confirming ? (
        <View style={styles.confirm}>
          <AppText variant="bodySmall">
            Make a new code? The current code stops working, but people who already sent a request stay in the list.
          </AppText>
          <PrimaryButton label="Make new code" icon="autorenew" onPress={regenerate} loading={busy} />
          <TextButton label="Keep current code" onPress={() => setConfirming(false)} disabled={busy} />
        </View>
      ) : (
        <View style={styles.actions}>
          <SecondaryButton label="Copy code" icon="content-copy" onPress={copy} style={styles.action} />
          {canChange ? (
            <TextButton label="New code" icon="autorenew" onPress={() => setConfirming(true)} style={styles.action} />
          ) : null}
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.md,
  },
  codeBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.control,
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  code: {
    letterSpacing: 2,
  },
  confirm: {
    gap: spacing.md,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  action: {
    flexGrow: 1,
  },
}));
