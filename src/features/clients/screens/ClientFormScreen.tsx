import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { AppText, Card, EmptyState, FormMessage, GradientHeader, HeaderIconButton, PrimaryButton, SaveBar, Screen, TextField } from '@/components';
import { friendlyError, hasErrors } from '@/features/auth/logic';
import { currentPage, goBack, whenOnPage } from '@/lib/navigation';
import { useNotice } from '@/store/notice';
import { useSession } from '@/store/session';
import { makeStyles, spacing, useColors } from '@/theme';

import { createClient, editClient, loadClient } from '../api';
import {
  canChangeClient,
  cleanClient,
  CLIENT_LIMITS,
  clientToDraft,
  EMPTY_CLIENT,
  findSimilar,
  validateClient,
  type Client,
  type ClientDraft,
  type ClientErrors,
} from '../logic';
import { useClients } from '../useClients';

const BACK = { pathname: '/sales', params: { section: 'clients' } } as const;

export function ClientFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const colors = useColors();
  const orgId = useSession((s) => s.org?.id ?? null);
  const uid = useSession((s) => s.user?.uid ?? null);
  const permission = useSession((s) => s.member?.permission ?? null);
  const [found, setFound] = useState<Client | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!orgId || !id) return undefined;
    let current = true;
    loadClient(orgId, id).then(
      (client) => current && setFound(client),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [orgId, id]);

  if (!orgId || !uid) return null;

  const loading = !!id && found === undefined && !failed;
  const allowed = !id || (found != null && canChangeClient(found, uid, permission));

  return (
    <Screen
      header={
        <GradientHeader
          title={id ? 'Edit client' : 'New client'}
          subtitle="Everyone in your team can see it."
          left={<HeaderIconButton icon="close" label="Cancel" onPress={() => goBack(BACK)} />}
        />
      }
    >
      {loading ? <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading" /> : null}
      {failed ? <FormMessage message="Could not load this client. Check your connection." /> : null}
      {allowed ? <ClientForm orgId={orgId} uid={uid} client={found ?? null} /> : null}
      {!allowed && !loading && !failed ? (
        <Card>
          <EmptyState
            icon="contacts"
            title={found === null ? 'This client was deleted' : 'You cannot change this client'}
            message="Only the person who added a client, a Leader or the Owner can edit it."
          />
        </Card>
      ) : null}
    </Screen>
  );
}

function ClientForm({ orgId, uid, client }: { orgId: string; uid: string; client: Client | null }) {
  const colors = useColors();
  const styles = useStyles();
  const { clients } = useClients(orgId);
  const [draft, setDraft] = useState<ClientDraft>(client ? clientToDraft(client) : EMPTY_CLIENT);
  const [errors, setErrors] = useState<ClientErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const similar = findSimilar(clients ?? [], draft, client?.id);

  const field = (key: keyof ClientDraft) => ({
    value: draft[key],
    error: errors[key],
    maxLength: CLIENT_LIMITS[key],
    onChangeText: (value: string) => {
      setProblem(null);
      setDraft((d) => ({ ...d, [key]: value }));
      setErrors((e) => ({ ...e, [key]: undefined }));
    },
  });

  const save = async () => {
    const found = validateClient(draft);
    setErrors(found);
    if (hasErrors(found)) {
      setProblem('Please fix the highlighted fields.');
      return;
    }
    const page = currentPage();
    setSaving(true);
    setProblem(null);
    try {
      if (client) {
        await editClient(orgId, client, uid, cleanClient(draft));
        useNotice.getState().show('Client updated');
        whenOnPage(page, () => goBack({ pathname: '/client/[id]', params: { id: client.id } }));
      } else {
        const id = await createClient(orgId, uid, cleanClient(draft));
        useNotice.getState().show('Client added');
        whenOnPage(page, () => router.replace({ pathname: '/client/[id]', params: { id } }));
      }
    } catch (error) {
      setProblem(friendlyError(error));
      setSaving(false);
    }
  };

  return (
    <Card style={styles.card}>
      <TextField label="Name" {...field('name')} autoCapitalize="words" />
      <TextField label="Company" {...field('company')} autoCapitalize="words" />
      <TextField label="Phone" {...field('phone')} keyboardType="phone-pad" helper="Used for the Call and WhatsApp buttons, e.g. 012-345 6789." />
      <TextField label="Email" {...field('email')} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      <TextField label="Notes" {...field('notes')} multiline />
      {similar ? (
        <AppText variant="bodySmall" color={colors.warningText} accessibilityLiveRegion="polite">
          {similar.name} is already in the list{similar.phone ? ` (${similar.phone})` : ''}. You can still save this one.
        </AppText>
      ) : null}
      <SaveBar saving={saving}>
        <FormMessage message={problem} />
        <PrimaryButton label={client ? 'Save changes' : 'Add client'} icon="check" onPress={() => void save()} loading={saving} />
      </SaveBar>
    </Card>
  );
}

const useStyles = makeStyles(() => ({ card: { gap: spacing.lg } }));
