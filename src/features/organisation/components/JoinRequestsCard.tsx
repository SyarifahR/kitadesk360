import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, Chip, FormMessage, PrimaryButton, SecondaryButton } from '@/components';
import { friendlyError, isRefused } from '@/features/auth/logic';
import { spacing, useColors } from '@/theme';

import { approveJoinRequest, listenToPendingRequests, rejectJoinRequest } from '../api';
import type { JoinRequest } from '../model';
import { PersonRow } from './PersonRow';

type Props = {
  orgId: string;
  approverUid: string;
  hideWhenEmpty?: boolean;
};

export function JoinRequestsCard({ orgId, approverUid, hideWhenEmpty = false }: Props) {
  const colors = useColors();
  const [requests, setRequests] = useState<JoinRequest[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(
    () =>
      listenToPendingRequests(
        orgId,
        (next) => {
          setRequests(next);
          setLoadError(false);
        },
        () => setLoadError(true),
      ),
    [orgId],
  );

  const decide = async (request: JoinRequest, approve: boolean) => {
    setBusy(request.uid);
    setMessage(null);
    try {
      if (approve) await approveJoinRequest(orgId, request, approverUid);
      else await rejectJoinRequest(orgId, request.uid, approverUid);
    } catch (e) {
      setMessage(isRefused(e) ? 'This request was already answered or cancelled.' : friendlyError(e));
    } finally {
      setBusy(null);
    }
  };

  if (hideWhenEmpty && !loadError && (requests === null || requests.length === 0)) return null;

  return (
    <Card style={styles.card}>
      <View style={styles.titleRow}>
        <AppText variant="h3" accessibilityRole="header" style={styles.title}>
          Join requests
        </AppText>
        {requests && requests.length > 0 ? <Chip label={`${requests.length} waiting`} tone="warning" /> : null}
      </View>
      {loadError ? (
        <AppText variant="bodySmall" color={colors.errorText}>
          Could not load join requests.
        </AppText>
      ) : requests === null ? (
        <AppText variant="bodySmall" color={colors.textSecondary}>
          Loading…
        </AppText>
      ) : requests.length === 0 ? (
        <AppText variant="bodySmall" color={colors.textSecondary}>
          No requests waiting. New requests appear here straight away.
        </AppText>
      ) : (
        requests.map((request) => (
          <PersonRow key={request.uid} person={request}>
            <View style={styles.actions}>
              <PrimaryButton
                label="Approve"
                accessibilityLabel={`Approve ${request.fullName}`}
                icon="check"
                onPress={() => decide(request, true)}
                loading={busy === request.uid}
                disabled={busy !== null}
                accessibilityHint={`Adds ${request.fullName} to the team`}
                style={styles.action}
              />
              <SecondaryButton
                label="Reject"
                accessibilityLabel={`Reject ${request.fullName}`}
                icon="close"
                onPress={() => decide(request, false)}
                disabled={busy !== null}
                accessibilityHint={`Turns down ${request.fullName}'s request`}
                style={styles.action}
              />
            </View>
          </PersonRow>
        ))
      )}
      <FormMessage message={message} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
  },
});
