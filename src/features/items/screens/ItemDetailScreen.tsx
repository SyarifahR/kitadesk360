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
  Screen,
  SecondaryButton,
  TextButton,
} from '@/components';
import type { IconName } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { useMembers } from '@/features/organisation/useMembers';
import { goBack } from '@/lib/navigation';
import { useNow } from '@/lib/useNow';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';
import { colors, itemTypeColors, spacing } from '@/theme';

import { listenToItem, updateItem } from '../api';
import {
  canEditItem,
  describeChanges,
  formatWhen,
  isOverdue,
  itemFieldsOf,
  priorityLabels,
  reminderLabels,
  STATUSES,
  statusLabels,
  telUrl,
  typeIcons,
  typeLabels,
  whatsappUrl,
  type Item,
  type ItemStatus,
} from '../logic';

export function ItemDetailScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);
  const schedule = usePendingDelete((s) => s.schedule);
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const { byUid } = useMembers(org?.id ?? null);
  const now = useNow();
  const [item, setItem] = useState<Item | null | undefined>(undefined);
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState<{ text: string; tone: 'error' | 'success' } | null>(null);
  const [busyStatus, setBusyStatus] = useState<ItemStatus | null>(null);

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

  if (!org || !member || !uid) return null;

  const back = () => goBack('/items');
  const editable = item ? canEditItem(item, uid, member.permission) : false;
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
        <FormMessage message="Could not load this item. Check your connection." />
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

  const tone = itemTypeColors[item.type];
  const overdue = isOverdue(item, now);
  const nameOf = (u: string) => (u === uid ? 'you' : (byUid.get(u)?.fullName ?? 'someone'));
  const assignee = byUid.get(item.assigneeUid);
  const creator = byUid.get(item.createdBy);
  const call = item.clientPhone ? telUrl(item.clientPhone) : null;
  const whatsapp = item.clientPhone ? whatsappUrl(item.clientPhone) : null;

  const changeStatus = async (status: ItemStatus) => {
    if (status === item.status) return;
    setBusyStatus(status);
    setMessage(null);
    try {
      const before = itemFieldsOf(item);
      const after = { ...before, status };
      await updateItem(org.id, item.id, after, uid, describeChanges(before, after, nameOf, org.timeZone));
      setMessage({ text: `Marked ${statusLabels[status].toLowerCase()}.`, tone: 'success' });
    } catch (error) {
      setMessage({ text: friendlyError(error), tone: 'error' });
    } finally {
      setBusyStatus(null);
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
          <Chip label={typeLabels[item.type]} tone={item.type} />
          <Chip
            label={`${priorityLabels[item.priority]} priority`}
            tone={item.priority === 'urgent' ? 'error' : item.priority === 'high' ? 'warning' : 'neutral'}
          />
          {overdue ? <Chip label="Overdue" tone="error" /> : null}
          {item.demo ? <Chip label="Demo data" tone="neutral" /> : null}
        </View>
        <DetailLine icon="schedule" text={formatWhen(item, org.timeZone, now)} color={overdue ? colors.errorText : undefined} />
        {item.location ? <DetailLine icon="place" text={item.location} /> : null}
        <View style={styles.person}>
          <Avatar name={assignee?.fullName ?? '?'} photo={assignee?.photo} size={36} />
          <View style={styles.flex}>
            <AppText variant="caption" color={colors.textSecondary}>
              For
            </AppText>
            <AppText variant="label">
              {item.assigneeUid === uid ? `${assignee?.fullName ?? 'You'} (you)` : (assignee?.fullName ?? 'Former team member')}
            </AppText>
          </View>
        </View>
        <AppText variant="caption" color={colors.textSecondary}>
          Created by {item.createdBy === uid ? 'you' : (creator?.fullName ?? 'a former team member')}
        </AppText>
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          Status
        </AppText>
        <View style={styles.chips}>
          {STATUSES.map((s) =>
            editable ? (
              <Chip
                key={s}
                label={busyStatus === s ? 'Saving…' : statusLabels[s]}
                selected={item.status === s}
                onPress={busyStatus ? undefined : () => void changeStatus(s)}
                accessibilityLabel={`Mark ${statusLabels[s]}`}
              />
            ) : item.status === s ? (
              <Chip key={s} label={statusLabels[s]} selected />
            ) : null,
          )}
        </View>
        <FormMessage message={message?.text ?? null} tone={message?.tone} />
      </Card>

      {item.type === 'appointment' && (item.clientName || item.clientPhone) ? (
        <Card style={styles.card}>
          <AppText variant="h3" accessibilityRole="header">
            Client
          </AppText>
          {item.clientName ? <DetailLine icon="person-outline" text={item.clientName} /> : null}
          {item.clientPhone ? <DetailLine icon="phone" text={item.clientPhone} /> : null}
          {call || whatsapp ? (
            <View style={styles.buttons}>
              {call ? (
                <SecondaryButton label="Call" icon="call" onPress={() => open(call)} style={styles.flexButton} />
              ) : null}
              {whatsapp ? (
                <SecondaryButton label="WhatsApp" icon="chat" onPress={() => open(whatsapp)} style={styles.flexButton} />
              ) : null}
            </View>
          ) : null}
        </Card>
      ) : null}

      {item.type === 'meeting' ? (
        <Card style={styles.card}>
          <AppText variant="h3" accessibilityRole="header">
            Attendees
          </AppText>
          {item.attendeeUids.length === 0 ? (
            <AppText variant="bodySmall" color={colors.textSecondary}>
              No attendees added.
            </AppText>
          ) : (
            item.attendeeUids.map((a) => {
              const m = byUid.get(a);
              return (
                <View key={a} style={styles.person}>
                  <Avatar name={m?.fullName ?? '?'} photo={m?.photo} size={32} />
                  <AppText variant="body">{m ? (a === uid ? `${m.fullName} (you)` : m.fullName) : 'Former team member'}</AppText>
                </View>
              );
            })
          )}
        </Card>
      ) : null}

      {item.notes ? (
        <Card style={styles.card}>
          <AppText variant="h3" accessibilityRole="header">
            Notes
          </AppText>
          <AppText variant="body">{item.notes}</AppText>
        </Card>
      ) : null}

      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          Reminders
        </AppText>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          {item.reminderOffsets.length ? item.reminderOffsets.map((o) => reminderLabels[o]).join(', ') : 'No reminders'}
        </AppText>
      </Card>

      <View style={styles.buttons}>
        <SecondaryButton
          label="Duplicate"
          icon="content-copy"
          onPress={() => router.push({ pathname: '/item/new', params: { from: item.id } })}
          style={styles.flexButton}
        />
      </View>
      {editable ? <TextButton label="Delete item" icon="delete-outline" onPress={remove} /> : null}
    </Screen>
  );
}

function DetailLine({ icon, text, color }: { icon: IconName; text: string; color?: string }) {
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
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  flexButton: {
    flexGrow: 1,
  },
});
