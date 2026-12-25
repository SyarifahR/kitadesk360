import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AppText, Card, Chip, EmptyState, FormMessage, GradientHeader, HeaderIconButton, LinkText, PrimaryButton, Screen, SecondaryButton, TextButton, TextField } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { shortDate } from '@/features/deals/format';
import { dateKey } from '@/features/items/logic';
import { pushBroadcast } from '@/features/notifications/api';
import type { Member, Organisation } from '@/features/organisation/model';
import { useMembers } from '@/features/organisation/useMembers';
import { leads } from '@/features/sales/visibility';
import { formatMoney } from '@/lib/money';
import { goBack } from '@/lib/navigation';
import { useNotice } from '@/store/notice';
import { useSession } from '@/store/session';
import { makeStyles, spacing, useColors } from '@/theme';

import { former } from '@/features/organisation/former';
import { decideClaim, deleteClaim } from '../api';
import { canDecide, canEditClaim, categoryLabels, CLAIM_LIMITS, claimLine, statusLabels, statusTones, type Claim, type Decision } from '../logic';
import { useClaim } from '../useClaims';

const BACK = { pathname: '/sales', params: { section: 'claims' } } as const;

export function ClaimScreen() {
  const colors = useColors();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);
  const { claim: found, error: failed } = useClaim(org?.id ?? null, id ?? null);

  if (!org || !uid || !member) return null;
  const hidden = found != null && found.uid !== uid && !leads(member.permission);
  const claim = hidden ? undefined : found;
  const error = failed || hidden;

  return (
    <Screen
      header={
        <GradientHeader
          title={claim ? formatMoney(claim.amount, org.currency) : 'Claim'}
          subtitle={claim ? categoryLabels[claim.category] : undefined}
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack(BACK)} />}
        />
      }
    >
      {error ? <FormMessage message="You cannot open this claim, or the connection was lost." /> : null}
      {claim === undefined && !error ? <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading claim" /> : null}
      {claim === null && !error ? (
        <Card>
          <EmptyState icon="receipt-long" title="This claim was deleted" />
        </Card>
      ) : null}
      {claim ? <ClaimDetails claim={claim} org={org} uid={uid} member={member} /> : null}
    </Screen>
  );
}

type Asking = 'delete' | 'reject' | null;

function ClaimDetails({ claim, org, uid, member }: { claim: Claim; org: Organisation; uid: string; member: Member }) {
  const styles = useStyles();
  const { byUid } = useMembers(org.id);
  const [asking, setAsking] = useState<Asking>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const editable = canEditClaim(claim, uid);
  const decides = canDecide(claim, uid, member.permission);
  const nameOf = (person: string) => (person === uid ? 'You' : (byUid.get(person)?.fullName ?? former(byUid, 'Former team member')));

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (e) {
      setProblem(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const decide = (status: Decision, why: string | null) =>
    run(async () => {
      await decideClaim(org.id, claim, uid, status, why);
      if (claim.uid !== uid) {
        pushBroadcast(org.id, {
          topic: 'claimAnswer',
          toUids: [claim.uid],
          mentions: [],
          title: `${status} your claim`,
          text: why ? `${claimLine(claim, org.currency)}. ${why}` : claimLine(claim, org.currency),
          claim: claim.id,
        }).catch(() => undefined);
      }
      useNotice.getState().show(status === 'approved' ? 'Claim approved' : 'Claim rejected');
      goBack(BACK);
    });

  const reject = () => {
    const why = reason.trim();
    if (!why) {
      setReasonError('Say why, so they know what to fix.');
      return;
    }
    void decide('rejected', why);
  };

  const remove = () =>
    run(async () => {
      await deleteClaim(org.id, claim.id);
      useNotice.getState().show('Claim deleted');
      goBack(BACK);
    });

  return (
    <>
      <Card style={styles.card}>
        <Chip label={statusLabels[claim.status]} tone={statusTones[claim.status]} />
        {claim.reason ? <Line label="Why it was rejected" value={claim.reason} /> : null}
        {claim.decidedBy ? (
          <Line
            label={claim.status === 'approved' ? 'Approved by' : 'Rejected by'}
            value={[nameOf(claim.decidedBy), claim.decidedAt != null ? shortDate(dateKey(claim.decidedAt, org.timeZone)) : null].filter(Boolean).join(' · ')}
          />
        ) : null}
        <Line label="Claimed by" value={nameOf(claim.uid)} />
        <Line label="Date on the receipt" value={shortDate(claim.day)} />
        <Line label="Client" value={claim.clientName ?? 'No client chosen'} />
        {claim.notes ? <Line label="Notes" value={claim.notes} /> : null}
        <FormMessage message={problem} />
        {editable && asking !== 'delete' ? (
          <View style={styles.actions}>
            <TextButton label={claim.status === 'rejected' ? 'Fix and send again' : 'Edit'} icon="edit" onPress={() => router.push({ pathname: '/claim-form', params: { id: claim.id } })} disabled={busy} />
            <TextButton label="Delete" icon="delete-outline" onPress={() => setAsking('delete')} disabled={busy} />
          </View>
        ) : null}
        {asking === 'delete' ? (
          <View>
            <AppText variant="bodySmall">Delete this claim? This cannot be undone.</AppText>
            <View style={styles.actions}>
              <TextButton label="Yes, delete" icon="delete-outline" onPress={() => void remove()} disabled={busy} />
              <TextButton label="Keep it" onPress={() => setAsking(null)} disabled={busy} />
            </View>
          </View>
        ) : null}
      </Card>
      {decides && asking !== 'delete' ? (
        <Card style={styles.card}>
          <AppText variant="h3" accessibilityRole="header">
            {claim.status === 'submitted' ? 'Your decision' : 'Change the decision'}
          </AppText>
          {asking === 'reject' ? (
            <>
              <TextField
                label="Reason"
                value={reason}
                onChangeText={(text) => {
                  setReason(text);
                  setReasonError(undefined);
                }}
                error={reasonError}
                maxLength={CLAIM_LIMITS.reason}
                multiline
                placeholder="e.g. Please add the parking receipt date"
              />
              <PrimaryButton label="Reject claim" icon="close" onPress={reject} loading={busy} />
              <TextButton label="Cancel" onPress={() => setAsking(null)} disabled={busy} />
            </>
          ) : (
            <>
              {claim.status === 'approved' ? null : <PrimaryButton label="Approve" icon="check" onPress={() => void decide('approved', null)} loading={busy} />}
              {claim.status === 'rejected' ? null : <SecondaryButton label="Reject" icon="close" onPress={() => setAsking('reject')} disabled={busy} />}
            </>
          )}
        </Card>
      ) : null}
    </>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <View>
      <AppText variant="caption" color={colors.textSecondary}>
        {label}
      </AppText>
      <LinkText variant="body" text={value} />
    </View>
  );
}

const useStyles = makeStyles(() => ({
  card: { gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -spacing.md },
}));
