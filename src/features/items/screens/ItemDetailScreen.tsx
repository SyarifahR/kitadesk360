import { MaterialIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import {
  AppText,
  Avatar,
  Card,
  Chip,
  EmptyState,
  FormMessage,
  GradientHeader,
  HeaderIconButton,
  PrimaryButton,
  Screen,
  SecondaryButton,
  TextButton,
  TextField,
} from '@/components';
import type { IconName } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { useMembers } from '@/features/organisation/useMembers';
import { goBack } from '@/lib/navigation';
import { useNow } from '@/lib/useNow';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';
import { spacing, typeTone, useColors } from '@/theme';

import { declineItem, listenToItem, updateItem } from '../api';
import { CommentsCard } from '../components/CommentsCard';
import {
  canDeclineItem,
  canEditItem,
  canManageItem,
  describeChanges,
  formatWhen,
  isOverdue,
  itemFieldsOf,
  ITEM_LIMITS,
  priorityLabels,
  reminderLabels,
  STATUSES,
  statusLabels,
  telUrl,
  typeIcons,
  typeLabels,
  validateText,
  whatsappUrl,
  type Item,
  type ItemStatus,
} from '../logic';

type Message = { text: string; tone: 'error' | 'success' } | null;

export function ItemDetailScreen() {
  const colors = useColors();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  const schedule = usePendingDelete((s) => s.schedule);
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const { byUid } = useMembers(org?.id ?? null);
  const now = useNow();
  const [item, setItem] = useState<Item | null | undefined>(undefined);
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [busyStatus, setBusyStatus] = useState<ItemStatus | null>(null);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [sendingDecline, setSendingDecline] = useState(false);

  useEffect(() => {
    if (!org || !id) return undefined;
    return listenToItem(
      org.id,
      id,
      (next, fromCache) => {
        if (next == null && fromCache) return;
        setItem(next);
      },
      () => setLoadError(true),
    );
  }, [org, id]);

  if (!org || !uid) return null;

  const back = () => goBack('/items');
  const editable = item ? canEditItem(item, uid) : false;
  const header = (
    <GradientHeader
      title={item ? typeLabels[item.type] : 'Item'}
      subtitle={org.name}
      left={<HeaderIconButton icon="arrow-back" label="Back" onPress={back} />}
      right={
        item && editable ? (
          <HeaderIconButton
            icon="edit"
            label="Edit item"
            onPress={() => router.push({ pathname: '/item/edit/[id]', params: { id: item.id } })}
          />
        ) : undefined
      }
    />
  );

  if (loadError) {
    return (
      <Screen header={header}>
        <Card>
          <EmptyState
            icon="lock-outline"
            title="You can't open this item"
            message="It may be private, or your connection dropped."
            actionLabel="Back to items"
            onAction={() => router.replace('/items')}
          />
        </Card>
      </Screen>
    );
  }

  if (item === undefined) {
    return (
      <Screen header={header}>
        <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading item" />
      </Screen>
    );
  }

  if (item === null || item.id === pendingId) {
    return (
      <Screen header={header}>
        <Card>
          <EmptyState
            icon="delete-outline"
            title="This item was deleted"
            actionLabel="Back to items"
            onAction={() => router.replace('/items')}
          />
        </Card>
      </Screen>
    );
  }

  const tone = typeTone(colors, item.type);
  const overdue = isOverdue(item, now);
  const nameOf = (u: string) => (u === uid ? 'you' : (byUid.get(u)?.fullName ?? 'someone'));
  const displayName = (u: string) =>
    u === uid ? `${byUid.get(u)?.fullName ?? 'You'} (you)` : (byUid.get(u)?.fullName ?? 'Former team member');
  const creator = byUid.get(item.createdBy);
  const call = item.clientPhone ? telUrl(item.clientPhone) : null;
  const whatsapp = item.clientPhone ? whatsappUrl(item.clientPhone) : null;
  const declinedOnly = item.declinedUids.filter((u) => !item.assigneeUids.includes(u));
  const visibilityText =
    item.visibility === 'team'
      ? 'Everyone in the team can see this'
      : item.visibility === 'private'
        ? 'Only visible to its creator'
        : `Visible to ${item.viewerUids.length} ${item.viewerUids.length === 1 ? 'person' : 'people'}`;

  const changeStatus = async (status: ItemStatus) => {
    if (status === item.status) return;
    setBusyStatus(status);
    setMessage(null);
    try {
      const before = itemFieldsOf(item);
      const after = { ...before, status };
      await updateItem(org.id, item, after, uid, describeChanges(before, after, nameOf, org.timeZone));
      setMessage({ text: `Marked ${statusLabels[status].toLowerCase()}.`, tone: 'success' });
    } catch (error) {
      setMessage({ text: friendlyError(error), tone: 'error' });
    } finally {
      setBusyStatus(null);
    }
  };

  const sendDecline = async () => {
    const problem = validateText(reason, ITEM_LIMITS.declineReason, 'Tell the creator why, so they can reassign it.');
    if (problem) {
      setReasonError(problem);
      return;
    }
    setSendingDecline(true);
    try {
      await declineItem(org.id, item, uid, reason);
      setDeclining(false);
      setReason('');
      setMessage({ text: `Declined. ${creator?.fullName ?? 'The creator'} has been told.`, tone: 'success' });
    } catch (error) {
      setReasonError(friendlyError(error));
    } finally {
      setSendingDecline(false);
    }
  };

  const remove = () => {
    schedule({ item, orgId: org.id, actorUid: uid });
    router.replace('/items');
  };

  const open = (url: string) => {
    Linking.openURL(url).catch(() => setMessage({ text: 'Could not open that on this device.', tone: 'error' }));
  };

  return (
    <Screen header={header}>
      <Card style={styles.card}>
        <View style={styles.titleRow}>
          <View style={[styles.typeIcon, { backgroundColor: tone.tint }]}>
            <MaterialIcons name={typeIcons[item.type]} size={24} color={tone.solid} aria-hidden />
          </View>
          <AppText variant="h2" accessibilityRole="header" style={styles.flex}>
            {item.title}
          </AppText>
        </View>
        <View style={styles.chips}>
          <Chip label={statusLabels[item.status]} tone={item.status === 'done' ? 'success' : item.status === 'cancelled' ? 'neutral' : 'primary'} />
          <Chip
            label={`${priorityLabels[item.priority]} priority`}
            tone={item.priority === 'urgent' ? 'error' : item.priority === 'high' ? 'warning' : 'neutral'}
          />
          {overdue ? <Chip label="Overdue" tone="error" /> : null}
          {item.demo ? <Chip label="Demo data" tone="neutral" /> : null}
        </View>
        <DetailLine icon="schedule" text={formatWhen(item, org.timeZone, now)} color={overdue ? colors.errorText : undefined} />
        {item.location ? <DetailLine icon="place" text={item.location} /> : null}
        <DetailLine icon={item.visibility === 'team' ? 'groups' : 'lock-outline'} text={visibilityText} />
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          Assigned to
        </AppText>
        {item.assigneeUids.map((a) => (
          <View key={a} style={styles.person}>
            <Avatar name={byUid.get(a)?.fullName ?? '?'} photo={byUid.get(a)?.photo} size={36} />
            <AppText variant="label" style={styles.flex}>
              {displayName(a)}
            </AppText>
          </View>
        ))}
        {declinedOnly.length > 0 ? (
          <AppText variant="caption" color={colors.warningText}>
            Declined by {declinedOnly.map((u) => (u === uid ? 'you' : (byUid.get(u)?.fullName ?? 'a former member'))).join(', ')}
          </AppText>
        ) : null}
        <AppText variant="caption" color={colors.textSecondary}>
          Created by {item.createdBy === uid ? 'you' : (creator?.fullName ?? 'a former team member')}
        </AppText>
        {canDeclineItem(item, uid) && !declining ? (
          <TextButton label="This isn't mine — decline" icon="undo" onPress={() => setDeclining(true)} />
        ) : null}
        {declining ? (
          <View style={styles.decline}>
            <TextField
              label="Why are you declining?"
              value={reason}
              onChangeText={(v) => {
                setReason(v);
                setReasonError(null);
              }}
              error={reasonError ?? undefined}
              helper={`${creator?.fullName ?? 'The creator'} gets a notice with your reason.`}
              maxLength={ITEM_LIMITS.declineReason}
              multiline
            />
            <PrimaryButton label="Decline and notify" icon="send" onPress={sendDecline} loading={sendingDecline} />
            <TextButton label="Keep it" onPress={() => setDeclining(false)} disabled={sendingDecline} />
          </View>
        ) : null}
      </Card>

      {editable ? (
        <Card style={styles.card}>
          <AppText variant="h3" accessibilityRole="header">
            Status
          </AppText>
          <View style={styles.chips}>
            {STATUSES.map((s) => (
              <Chip
                key={s}
                label={busyStatus === s ? 'Saving…' : statusLabels[s]}
                selected={item.status === s}
                onPress={busyStatus ? undefined : () => void changeStatus(s)}
                accessibilityLabel={`Mark ${statusLabels[s]}`}
              />
            ))}
          </View>
        </Card>
      ) : null}
      <FormMessage message={message?.text ?? null} tone={message?.tone} />

      {item.type === 'appointment' && (item.clientName || item.clientPhone) ? (
        <Card style={styles.card}>
          <AppText variant="h3" accessibilityRole="header">
            Client
          </AppText>
          {item.clientName ? <DetailLine icon="person-outline" text={item.clientName} /> : null}
          {item.clientPhone ? <DetailLine icon="phone" text={item.clientPhone} /> : null}
          {call || whatsapp ? (
            <View style={styles.buttons}>
              {call ? <SecondaryButton label="Call" icon="call" onPress={() => open(call)} style={styles.flexButton} /> : null}
              {whatsapp ? (
                <SecondaryButton label="WhatsApp" icon="chat" onPress={() => open(whatsapp)} style={styles.flexButton} />
              ) : null}
            </View>
          ) : null}
        </Card>
      ) : null}

      {item.type === 'meeting' && item.attendeeUids.length > 0 ? (
        <Card style={styles.card}>
          <AppText variant="h3" accessibilityRole="header">
            Attendees
          </AppText>
          {item.attendeeUids.map((a) => (
            <View key={a} style={styles.person}>
              <Avatar name={byUid.get(a)?.fullName ?? '?'} photo={byUid.get(a)?.photo} size={32} />
              <AppText variant="body">{displayName(a)}</AppText>
            </View>
          ))}
        </Card>
      ) : null}

      {item.notes || item.reminderOffsets.length ? (
        <Card style={styles.card}>
          {item.notes ? (
            <>
              <AppText variant="h3" accessibilityRole="header">
                Notes
              </AppText>
              <AppText variant="body">{item.notes}</AppText>
            </>
          ) : null}
          {item.reminderOffsets.length ? (
            <DetailLine icon="notifications-none" text={item.reminderOffsets.map((o) => reminderLabels[o]).join(', ')} />
          ) : null}
        </Card>
      ) : null}

      {item.legacy ? null : <CommentsCard orgId={org.id} item={item} uid={uid} byUid={byUid} timeZone={org.timeZone} now={now} />}

      <View style={styles.buttons}>
        <SecondaryButton
          label="Duplicate"
          icon="content-copy"
          onPress={() => router.push({ pathname: '/item/new', params: { from: item.id } })}
          style={styles.flexButton}
        />
      </View>
      {canManageItem(item, uid) ? <TextButton label="Delete item" icon="delete-outline" onPress={remove} /> : null}
    </Screen>
  );
}

function DetailLine({ icon, text, color }: { icon: IconName; text: string; color?: string }) {
  const colors = useColors();
  return (
    <View style={styles.line}>
      <MaterialIcons name={icon} size={20} color={color ?? colors.textSecondary} aria-hidden />
      <AppText variant="body" color={color} style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  typeIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  decline: {
    gap: spacing.sm,
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  flexButton: {
    flexGrow: 1,
  },
});
