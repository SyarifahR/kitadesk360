import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Card,
  FormMessage,
  GradientHeader,
  HeaderIconButton,
  IconCircle,
  PrimaryButton,
  Screen,
  TextButton,
  TextField,
} from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { useSession } from '@/store/session';
import { spacing, useColors } from '@/theme';

import { findOrgByCode, sendJoinRequest, type FoundOrg } from '../api';
import { JoinCodeNotFoundError, validateJoinCode } from '../logic';
import { backToStart } from '../navigation';

const CODE_REPLACED = 'This code was just replaced. Ask your team leader for the new one.';

export function JoinOrgScreen() {
  const colors = useColors();
  const profile = useSession((s) => s.profile);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [found, setFound] = useState<FoundOrg | null>(null);
  const [busy, setBusy] = useState(false);

  const lookUp = async () => {
    const problem = validateJoinCode(code);
    setError(problem);
    setFormError(null);
    if (problem) return;
    setBusy(true);
    try {
      setFound(await findOrgByCode(code));
    } catch (e) {
      if (e instanceof JoinCodeNotFoundError) setError(e.message);
      else setFormError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!found || !profile) return;
    setBusy(true);
    setFormError(null);
    try {
      await sendJoinRequest(found, profile);
    } catch (e) {
      if (e instanceof JoinCodeNotFoundError) {
        setFound(null);
        setError(CODE_REPLACED);
      } else setFormError(friendlyError(e));
      setBusy(false);
    }
  };

  return (
    <Screen
      header={
        <GradientHeader
          title="Join your team"
          subtitle="Enter the code your team leader shared with you."
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={backToStart} />}
        />
      }
    >
      {found ? (
        <Card style={styles.form}>
          <View style={styles.found}>
            <IconCircle icon="groups" />
            <View style={styles.foundText}>
              <AppText variant="caption" color={colors.textSecondary}>
                {found.code}
              </AppText>
              <AppText variant="h3">Join {found.orgName}?</AppText>
            </View>
          </View>
          <AppText variant="bodySmall" color={colors.textSecondary}>
            The Owner or a Leader will see your name, username and job title, and approve your request.
          </AppText>
          <FormMessage message={formError} />
          <PrimaryButton label="Send join request" icon="send" onPress={send} loading={busy} />
          <TextButton label="Use a different code" onPress={() => setFound(null)} disabled={busy} />
        </Card>
      ) : (
        <Card style={styles.form}>
          <TextField
            label="Join code"
            value={code}
            onChangeText={(value) => setCode(value.toUpperCase())}
            placeholder="KD-7F3K9Q"
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            maxLength={12}
            error={error ?? undefined}
            returnKeyType="go"
            onSubmitEditing={lookUp}
          />
          <FormMessage message={formError} />
          <PrimaryButton label="Find team" icon="search" onPress={lookUp} loading={busy} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
  found: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  foundText: {
    flex: 1,
    gap: spacing.xs,
  },
});
