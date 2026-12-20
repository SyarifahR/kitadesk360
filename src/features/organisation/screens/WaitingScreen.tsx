import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, FormMessage, GradientHeader, IconCircle, PrimaryButton, Screen, SecondaryButton } from '@/components';
import { SignOutButton } from '@/features/auth/components/SignOutButton';
import { VerifyEmailBanner } from '@/features/auth/components/VerifyEmailBanner';
import { friendlyError } from '@/features/auth/logic';
import { useSession } from '@/store/session';
import { spacing, useColors } from '@/theme';

import { cancelJoinRequest, finishJoining, listenToMyJoinRequest } from '../api';
import type { JoinRequest } from '../model';

type RequestView = { state: 'loading' } | { state: 'ready'; request: JoinRequest | null } | { state: 'error' };

export function WaitingScreen() {
  const colors = useColors();
  const uid = useSession((s) => s.user?.uid ?? null);
  const orgId = useSession((s) => s.profile?.pendingOrgId ?? null);
  const [view, setView] = useState<RequestView>({ state: 'loading' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!uid || !orgId) return;
    return listenToMyJoinRequest(
      orgId,
      uid,
      (request, fromCache) => {
        if (!request && fromCache) return;
        setView({ state: 'ready', request });
        if (request?.status === 'approved') {
          finishJoining(orgId, uid).catch((e) => setMessage(friendlyError(e)));
        }
      },
      () => setView({ state: 'error' }),
    );
  }, [uid, orgId]);

  const cancel = async () => {
    if (!uid || !orgId) return;
    setBusy(true);
    setMessage(null);
    try {
      await cancelJoinRequest(orgId, uid);
    } catch (e) {
      setMessage(friendlyError(e));
      setBusy(false);
    }
  };

  const request = view.state === 'ready' ? view.request : null;
  const rejected = request?.status === 'rejected' || (view.state === 'ready' && !request);
  const orgName = request?.orgName || 'the team';

  return (
    <Screen
      header={
        <GradientHeader
          title={rejected ? 'Request not approved' : 'Waiting for approval'}
          subtitle={rejected ? 'You can try a different code.' : 'This page updates by itself.'}
        />
      }
    >
      <VerifyEmailBanner />
      <Card style={styles.card}>
        <View style={styles.row}>
          {rejected ? (
            <IconCircle icon="block" color={colors.errorText} background={colors.errorTint} />
          ) : (
            <IconCircle icon="hourglass-top" color={colors.warningText} background={colors.warningTint} />
          )}
          <View style={styles.text}>
            {view.state === 'loading' ? (
              <AppText variant="body">Checking your request…</AppText>
            ) : view.state === 'error' ? (
              <AppText variant="body">We could not check your request. Check your connection.</AppText>
            ) : rejected ? (
              <AppText variant="body">
                {request ? `Your request to join ${orgName} was not approved.` : 'Your join request is no longer there.'}{' '}
                Check the code with your team leader and try again.
              </AppText>
            ) : request?.status === 'approved' ? (
              <AppText variant="body">Approved! Opening {orgName}…</AppText>
            ) : (
              <AppText variant="body">
                Your request to join <AppText variant="label">{orgName}</AppText> has been sent. The Owner or a Leader
                needs to approve it.
              </AppText>
            )}
          </View>
        </View>
        <FormMessage message={message} />
        {rejected ? (
          <PrimaryButton label="Try another code" icon="refresh" onPress={cancel} loading={busy} />
        ) : (
          <SecondaryButton label="Cancel request" icon="close" onPress={cancel} loading={busy} />
        )}
      </Card>
      <SignOutButton />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
  },
  text: {
    flex: 1,
  },
});
