import { useState } from 'react';
import { StyleSheet } from 'react-native';

import {
  AppText,
  Card,
  FormMessage,
  GradientHeader,
  HeaderIconButton,
  PrimaryButton,
  SaveBar,
  Screen,
  TextField,
} from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { useSession } from '@/store/session';
import { spacing, useColors } from '@/theme';

import { createOrganisation } from '../api';
import { formatTimeZone, ORG_DEFAULTS, ORG_NAME_MAX, validateOrgName } from '../logic';
import { backToStart } from '../navigation';

export function CreateOrgScreen() {
  const colors = useColors();
  const profile = useSession((s) => s.profile);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const problem = validateOrgName(name);
    setError(problem);
    if (problem || !profile) return;
    setBusy(true);
    setFormError(null);
    try {
      await createOrganisation(name, profile);
    } catch (e) {
      setFormError(friendlyError(e));
      setBusy(false);
    }
  };

  return (
    <Screen
      header={
        <GradientHeader
          title="Create an organisation"
          subtitle="You will be the Owner and can invite your team."
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={backToStart} />}
        />
      }
    >
      <Card style={styles.form}>
        <TextField
          label="Organisation name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Acme Sales Team"
          autoCapitalize="words"
          maxLength={ORG_NAME_MAX}
          error={error ?? undefined}
          returnKeyType="done"
          onSubmitEditing={submit}
        />
        <AppText variant="bodySmall" color={colors.textSecondary}>
          Time zone {formatTimeZone(ORG_DEFAULTS.timeZone)} · Currency {ORG_DEFAULTS.currency} · Working hours{' '}
          {ORG_DEFAULTS.workingHours.start} to {ORG_DEFAULTS.workingHours.end}, Monday to Friday. You can change these
          later in settings.
        </AppText>
      </Card>
      <SaveBar>
        <FormMessage message={formError} />
        <PrimaryButton label="Create organisation" icon="check" onPress={submit} loading={busy} />
      </SaveBar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
});
