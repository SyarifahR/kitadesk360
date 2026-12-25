import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AppText, Card, Chip, DateField, EmptyState, FormMessage, GradientHeader, HeaderIconButton, PrimaryButton, SaveBar, Screen, TextField } from '@/components';
import { friendlyError, hasErrors } from '@/features/auth/logic';
import { ClientField } from '@/features/clients/components/ClientField';
import { dateKey } from '@/features/items/logic';
import { pushBroadcast } from '@/features/notifications/api';
import type { Organisation } from '@/features/organisation/model';
import { useMembers } from '@/features/organisation/useMembers';
import { leads } from '@/features/sales/visibility';
import { currencySymbol } from '@/lib/money';
import { currentPage, goBack, whenOnPage } from '@/lib/navigation';
import { useNow } from '@/lib/useNow';
import { useNotice } from '@/store/notice';
import { useSession } from '@/store/session';
import { makeStyles, spacing, useColors } from '@/theme';

import { changeClaim, sendClaim } from '../api';
import { ReceiptScan } from '../components/ReceiptScan';
import {
  applyReceipt,
  canEditClaim,
  CATEGORIES,
  categoryLabels,
  CLAIM_LIMITS,
  claimLine,
  claimToDraft,
  draftToClaim,
  newClaim,
  receiptMessage,
  validateClaim,
  type Claim,
  type ClaimDraft,
  type ClaimErrors,
} from '../logic';
import type { ReceiptFacts } from '../scan/receiptText';
import { useClaim } from '../useClaims';

const BACK = { pathname: '/sales', params: { section: 'claims' } } as const;

export function ClaimFormScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  const { claim, error } = useClaim(org?.id ?? null, id ?? null);

  if (!org || !uid) return null;
  const loading = !!id && claim === undefined && !error;
  const allowed = !id || (claim != null && canEditClaim(claim, uid));

  return (
    <Screen
      header={
        <GradientHeader
          title={id ? 'Change claim' : 'New claim'}
          subtitle="Seen by you, Leaders and the Owner."
          left={<HeaderIconButton icon="close" label="Cancel" onPress={() => goBack(BACK)} />}
        />
      }
    >
      {loading ? <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading" /> : null}
      {allowed ? <ClaimForm org={org} uid={uid} claim={claim ?? null} /> : null}
      {!allowed && !loading ? (
        <Card>
          <EmptyState icon="receipt-long" title={claim === null && !error ? 'This claim was deleted' : 'You cannot change this claim'} message="You can change your own claims until they are approved." />
        </Card>
      ) : null}
    </Screen>
  );
}

function ClaimForm({ org, uid, claim }: { org: Organisation; uid: string; claim: Claim | null }) {
  const colors = useColors();
  const styles = useStyles();
  const { members } = useMembers(org.id);
  const today = dateKey(useNow(), org.timeZone);
  const [draft, setDraft] = useState<ClaimDraft>(() => (claim ? claimToDraft(claim) : newClaim(today)));
  const [errors, setErrors] = useState<ClaimErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const again = claim?.status === 'rejected';

  const set = (patch: Partial<ClaimDraft>) => {
    setProblem(null);
    setDraft((d) => ({ ...d, ...patch }));
    setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) }));
  };

  const fillIn = (facts: ReceiptFacts) => {
    const { patch, found } = applyReceipt(draft, facts, today);
    set(patch);
    return receiptMessage(found);
  };

  const save = async () => {
    const found = validateClaim(draft, dateKey(Date.now(), org.timeZone));
    setErrors(found);
    if (hasErrors(found)) {
      setProblem('Please fix the highlighted fields.');
      return;
    }
    const page = currentPage();
    setSaving(true);
    setProblem(null);
    const fields = draftToClaim(draft);
    try {
      const id = claim ? claim.id : await sendClaim(org.id, uid, fields);
      if (claim) await changeClaim(org.id, claim.id, uid, fields);
      if (!claim || again) {
        const toUids = (members ?? []).filter((m) => m.uid !== uid && leads(m.permission)).map((m) => m.uid);
        pushBroadcast(org.id, {
          topic: 'claimSent',
          toUids,
          mentions: [],
          title: again ? 'sent a claim again' : 'sent a claim',
          text: claimLine(fields, org.currency),
          claim: id,
        }).catch(() => undefined);
      }
      useNotice.getState().show(claim && !again ? 'Claim updated' : 'Claim sent');
      whenOnPage(page, () => goBack(claim ? { pathname: '/claim/[id]', params: { id } } : BACK));
    } catch (e) {
      setProblem(friendlyError(e));
      setSaving(false);
    }
  };

  return (
    <Card style={styles.card}>
      <ReceiptScan onRead={fillIn} />
      <View>
        <AppText variant="label">What was it for?</AppText>
        <View style={styles.chips}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={categoryLabels[c]} selected={draft.category === c} onPress={() => set({ category: c, notes: draft.notes })} />
          ))}
        </View>
        {errors.category ? (
          <AppText variant="caption" color={colors.errorText}>
            {errors.category}
          </AppText>
        ) : null}
      </View>
      <TextField
        label={`Amount (${currencySymbol(org.currency)})`}
        value={draft.amount}
        onChangeText={(amount) => set({ amount })}
        error={errors.amount}
        maxLength={14}
        keyboardType="decimal-pad"
        placeholder="e.g. 45.60"
      />
      <DateField label="Date on the receipt" value={draft.day} today={today} onChange={(day) => set({ day })} error={errors.day} />
      <ClientField listOnly orgId={org.id} uid={uid} value={{ clientId: draft.clientId, clientName: draft.clientName, clientPhone: '' }} onChange={({ clientId, clientName }) => set({ clientId, clientName })} />
      <TextField label="Notes" value={draft.notes} onChangeText={(notes) => set({ notes })} error={errors.notes} maxLength={CLAIM_LIMITS.notes} multiline placeholder="e.g. Trip to Klang and back" />
      <AppText variant="caption" color={colors.textSecondary}>
        Keep the paper receipt. Your Leader may ask to see it.
      </AppText>
      <SaveBar saving={saving}>
        <FormMessage message={again && claim?.reason ? `Rejected: ${claim.reason}` : null} />
        <FormMessage message={problem} />
        <PrimaryButton label={again ? 'Send again' : claim ? 'Save changes' : 'Send claim'} icon="check" onPress={() => void save()} loading={saving} />
      </SaveBar>
    </Card>
  );
}

const useStyles = makeStyles(() => ({
  card: { gap: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.sm },
}));
