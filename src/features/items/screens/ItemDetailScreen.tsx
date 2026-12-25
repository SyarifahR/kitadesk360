import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedReaction, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import {
  AppText,
  Avatar,
  Card,
  Chip,
  EmptyState,
  FormMessage,
  GradientHeader,
  HeaderIconButton, LONG_TITLE,
  LinkText,
  MultiSelectField,
  PrimaryButton,
  RoundAction,
  Screen,
  SecondaryButton,
  SelectField,
  TextButton,
  TextField,
} from '@/components';
import type { IconName, ScreenHandle } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { useClient } from '@/features/clients/useClients';
import { useMembers } from '@/features/organisation/useMembers';
import { goBack } from '@/lib/navigation';
import { useNow } from '@/lib/useNow';
import { usePendingDelete } from '@/store/pendingDelete';
import { usePush } from '@/store/push';
import { useSession } from '@/store/session';
import { layout, radius, spacing, typeTone, useColors } from '@/theme';

import {
  acceptItem,
  addComment,
  keepItemNoticesRead,
  listenToItem,
  listenToMyReminders,
  setMyDone,
  setMyReminders,
  updateItem,
} from '../api';
import { ReminderHint } from '@/features/reminders/components/ReminderHint';
import { former } from '@/features/organisation/former';
import { CommentsCard, type CommentJump } from '../components/CommentsCard';
import {
  awaitingUids,
  canComment,
  canSeeTicks,
  canSetStatus,
  canTickMine,
  isLeftBehind,
  isOpen,
  REMINDER_OFFSETS,
  canEditItem,
  canSeeItem,
  canDeleteItem,
  describeChanges,
  formatWhen,
  isAwaiting,
  isOverdue,
  itemFieldsOf,
  ITEM_LIMITS,
  LATEST_COMMENT,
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
  type ReminderOffset,
} from '../logic';

type Message = { text: string; tone: 'error' | 'success' } | null;

export function ItemDetailScreen() {
  const colors = useColors();
  const params = useLocalSearchParams<{ id: string; comment?: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const linked = Array.isArray(params.comment) ? params.comment[0] : params.comment;
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  const schedule = usePendingDelete((s) => s.schedule);
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const { byUid } = useMembers(org?.id ?? null);
  const now = useNow();
  const [item, setItem] = useState<Item | null | undefined>(undefined);
  const [loadError, setLoadError] = useState(false);
  const { client } = useClient(org?.id ?? null, item?.clientId ?? null);
  const [message, setMessage] = useState<Message>(null);
  const [busyStatus, setBusyStatus] = useState<ItemStatus | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [tickBusy, setTickBusy] = useState(false);
  const [reminders, setReminders] = useState<ReminderOffset[]>([]);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [jump, setJump] = useState<CommentJump | null>(linked ? { to: linked, key: 0 } : null);
  const [fresh, setFresh] = useState<string[]>([]);
  const [reading, setReading] = useState(false);
  const screenRef = useRef<ScreenHandle>(null);
  const { height: windowHeight } = useWindowDimensions();
  const scrollY = useSharedValue(0);
  const commentsY = useSharedValue(Number.MAX_SAFE_INTEGER);
  const [detailsHeight, setDetailsHeight] = useState(0);
  const titleStyle = useAnimatedStyle(() => {
    const end = Math.max(detailsHeight, 1);
    const r = interpolate(scrollY.get(), [Math.max(0, end - radius.card), end], [0, radius.card], Extrapolation.CLAMP);
    return { borderBottomLeftRadius: r, borderBottomRightRadius: r };
  }, [detailsHeight]);
  const gapStyle = useAnimatedStyle(() => {
    const end = Math.max(detailsHeight, 1);
    return { opacity: interpolate(scrollY.get(), [Math.max(0, end - radius.card), end], [0, 1], Extrapolation.CLAMP) };
  }, [detailsHeight]);

  const onReading = (next: boolean) => {
    setReading(next);
    setFresh([]);
  };
  useAnimatedReaction(
    () => scrollY.get() > 0 && scrollY.get() + windowHeight / 2 >= commentsY.get(),
    (next, before) => {
      if (before !== null && next !== before) scheduleOnRN(onReading, next);
    },
    [windowHeight],
  );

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

  useEffect(() => {
    if (!uid || !id) return undefined;
    return listenToMyReminders(uid, id, setReminders, () => setReminders([]));
  }, [uid, id]);

  const orgId = org?.id ?? null;
  useFocusEffect(
    useCallback(() => {
      if (!orgId || !uid || !id) return undefined;
      usePush.getState().setOpenItem(id);
      const stop = keepItemNoticesRead(orgId, uid, id, (ids) => setFresh((known) => [...new Set([...known, ...ids])]));
      return () => {
        usePush.getState().setOpenItem(null);
        stop();
      };
    }, [orgId, uid, id]),
  );

  if (!org || !uid) return null;

  const hidden = item != null && !canSeeItem(item, uid);
  const back = () => goBack('/items');
  const editable = item ? canEditItem(item, uid) : false;
  const header = (
    <GradientHeader
      title={item && !hidden ? typeLabels[item.type] : 'Item'}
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

  if (loadError || hidden) {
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
    u === uid ? `${byUid.get(u)?.fullName ?? 'You'} (you)` : (byUid.get(u)?.fullName ?? former(byUid, 'Former team member'));
  const creator = byUid.get(item.createdBy);
  const clientName = client?.name ?? item.clientName;
  const clientPhone = client ? client.phone : item.clientPhone;
  const call = clientPhone ? telUrl(clientPhone) : null;
  const whatsapp = clientPhone ? whatsappUrl(clientPhone) : null;
  const declinedOnly = item.declinedUids.filter((u) => !item.assigneeUids.includes(u));
  const waiting = awaitingUids(item);
  const statusAllowed = canSetStatus(item, uid);
  const showTicks = canSeeTicks(item, uid) && !item.legacy;
  const others = item.assigneeUids.filter((u) => u !== item.picUid && !waiting.includes(u));
  const mineDone = item.picUid !== uid && item.doneUids.includes(uid);

  const toggleMine = async () => {
    setTickBusy(true);
    setMessage(null);
    try {
      await setMyDone(org.id, item, uid, !mineDone);
    } catch (error) {
      setMessage({ text: friendlyError(error), tone: 'error' });
    } finally {
      setTickBusy(false);
    }
  };

  const saveReminders = async (next: ReminderOffset[]) => {
    setReminders(next);
    try {
      await setMyReminders(uid, org.id, item.id, next);
    } catch (error) {
      setMessage({ text: friendlyError(error), tone: 'error' });
    }
  };
  const awaitingMe = !item.legacy && isAwaiting(item, uid);
  const creatorName = item.createdBy === uid ? 'You' : (creator?.fullName ?? former(byUid, 'A former team member'));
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

  const accept = async () => {
    setAccepting(true);
    setMessage(null);
    try {
      await acceptItem(org.id, item, uid);
      setMessage({ text: `Accepted. It is now in My tasks, and ${creator?.fullName ?? 'the creator'} has been told.`, tone: 'success' });
    } catch (error) {
      setMessage({ text: friendlyError(error), tone: 'error' });
    } finally {
      setAccepting(false);
    }
  };

  const sendFeedback = async () => {
    const problem = validateText(feedback, ITEM_LIMITS.comment, 'Write your feedback first.');
    if (problem) {
      setFeedbackError(problem);
      return;
    }
    setSendingFeedback(true);
    try {
      await addComment(org.id, item, uid, feedback, [], [item.createdBy]);
      setFeedback('');
      setFeedbackOpen(false);
      setMessage({ text: 'Feedback sent. The task stays waiting until you accept it.', tone: 'success' });
    } catch (error) {
      setFeedbackError(friendlyError(error));
    } finally {
      setSendingFeedback(false);
    }
  };

  const remove = () => {
    schedule({ item, orgId: org.id, actorUid: uid });
    router.replace('/items');
  };

  const open = (url: string) => {
    Linking.openURL(url).catch(() => setMessage({ text: 'Could not open that on this device.', tone: 'error' }));
  };

  const newComments = reading ? 0 : fresh.length;
  const goToComments = () => {
    setJump({ to: fresh[0] ?? LATEST_COMMENT, key: (jump?.key ?? 0) + 1 });
    setFresh([]);
  };

  const pinned = (
    <>
      {awaitingMe ? (
        <Card style={[styles.pinCard, { borderColor: colors.primary, borderWidth: 2 }]}>
          <View style={styles.line}>
            <MaterialIcons name="assignment-ind" size={20} color={colors.primary} aria-hidden />
            <View style={styles.flex}>
              <AppText variant="label" accessibilityRole="header">
                Waiting for you
              </AppText>
              <AppText variant="caption" color={colors.textSecondary} numberOfLines={2}>
                From {creatorName}. Accept to add it to your list, or send feedback first.
              </AppText>
            </View>
          </View>
          <View style={styles.buttons}>
            <PrimaryButton compact label="Accept" icon="check" onPress={accept} loading={accepting} style={styles.flexButton} />
            <SecondaryButton
              compact
              label="Send feedback"
              icon="chat-bubble-outline"
              onPress={() => setFeedbackOpen(true)}
              disabled={accepting || feedbackOpen}
              style={styles.flexButton}
            />
          </View>
        </Card>
      ) : null}
      <View>
        <Animated.View style={[styles.titleTile, { backgroundColor: colors.surface }, titleStyle]}>
          <View style={styles.titleRow}>
            <View style={[styles.typeIcon, { backgroundColor: tone.tint }]}>
              <MaterialIcons name={typeIcons[item.type]} size={18} color={tone.solid} aria-hidden />
            </View>
            <AppText variant="h3" accessibilityRole="header" numberOfLines={2} style={styles.flex}>
              {item.title}
            </AppText>
            {canComment(item, uid) ? <CommentsButton count={newComments} onPress={goToComments} /> : null}
          </View>
        </Animated.View>
        <Animated.View style={[styles.tileGap, { backgroundColor: colors.background }, gapStyle]} />
      </View>
    </>
  );

  const details = (
    <Card
      style={styles.detailsCard}
      onLayout={(e) => {
        const h = Math.round(e.nativeEvent.layout.height);
        if (h > 0 && h !== detailsHeight) setDetailsHeight(h);
      }}
    >
      <View style={styles.chips}>
        <Chip label={statusLabels[item.status]} tone={item.status === 'done' ? 'success' : item.status === 'cancelled' ? 'neutral' : 'primary'} />
        <Chip
          label={priorityLabels[item.priority]}
          tone={item.priority === 'urgent' ? 'error' : item.priority === 'high' ? 'warning' : 'neutral'}
          accessibilityLabel={`${priorityLabels[item.priority]} priority`}
        />
        {overdue ? <Chip label="Overdue" tone="error" /> : null}
        {item.demo ? <Chip label="Demo data" tone="neutral" /> : null}
      </View>
      {item.title.length > LONG_TITLE ? <AppText variant="label">{item.title}</AppText> : null}
      <DetailLine icon="schedule" text={formatWhen(item, org.timeZone, now)} color={overdue ? colors.errorText : undefined} />
      {item.location ? <DetailLine icon="place" text={item.location} /> : null}
      <DetailLine icon={item.visibility === 'team' ? 'groups' : 'lock-outline'} text={visibilityText} />
    </Card>
  );

  const reminderSummary = (values: readonly string[]) =>
    values.length === 0 ? 'Off' : values.length === 1 ? shortReminder[Number(values[0]) as ReminderOffset] : `${values.length} reminders`;
  const showReminders = item.assigneeUids.includes(uid) && !item.legacy;

  return (
    <Screen ref={screenRef} header={header} pinned={pinned} pinnedFlush scrollY={scrollY}>
      {details}
      {feedbackOpen ? (
        <Card style={styles.card}>
          <TextField
            label="Your feedback"
            value={feedback}
            onChangeText={(v) => {
              setFeedback(v);
              setFeedbackError(null);
            }}
            error={feedbackError ?? undefined}
            helper={`${creator?.fullName ?? 'The creator'} gets a notice. You can accept later.`}
            maxLength={ITEM_LIMITS.comment}
            multiline
          />
          <View style={styles.buttons}>
            <PrimaryButton compact label="Send" icon="send" onPress={sendFeedback} loading={sendingFeedback} style={styles.flexButton} />
            <TextButton label="Cancel" onPress={() => setFeedbackOpen(false)} disabled={sendingFeedback} />
          </View>
        </Card>
      ) : null}

      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          People
        </AppText>
        {[item.picUid, ...item.assigneeUids.filter((a) => a !== item.picUid)].map((a) => {
          const pending = waiting.includes(a) && !item.legacy;
          const tick = a === item.picUid ? !isOpen(item.status) : item.doneUids.includes(a);
          return (
            <View key={a} style={styles.person}>
              <Avatar name={byUid.get(a)?.fullName ?? '?'} photo={byUid.get(a)?.photo} size={36} />
              <View style={styles.flex}>
                <AppText variant="label">{displayName(a)}</AppText>
                <AppText variant="caption" color={pending ? colors.warningText : colors.textSecondary}>
                  {[a === item.picUid ? 'PIC' : 'Involved', pending ? 'Waiting to accept' : null].filter(Boolean).join(' · ')}
                </AppText>
              </View>
              {showTicks && !pending ? (
                <MaterialIcons
                  name={tick ? 'check-circle' : 'radio-button-unchecked'}
                  size={22}
                  color={tick ? colors.successText : colors.textSecondary}
                  accessibilityLabel={tick ? 'Done' : 'Not done yet'}
                />
              ) : null}
            </View>
          );
        })}
        {showTicks && others.length > 0 ? (
          <AppText variant="caption" color={colors.textSecondary}>
            {others.filter((u) => item.doneUids.includes(u)).length} of {others.length} people involved ticked their part done.
          </AppText>
        ) : null}
        {declinedOnly.length > 0 ? (
          <AppText variant="caption" color={colors.warningText}>
            Declined by {declinedOnly.map((u) => (u === uid ? 'you' : (byUid.get(u)?.fullName ?? former(byUid, 'a former member')))).join(', ')}
          </AppText>
        ) : null}
        <AppText variant="caption" color={colors.textSecondary}>
          Created by {item.createdBy === uid ? 'you' : (creator?.fullName ?? former(byUid, 'a former team member'))}
        </AppText>
      </Card>

      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <SelectField
              compact
              label="Status"
              value={item.status}
              options={STATUSES.map((st) => ({ value: st, label: busyStatus === st ? 'Saving…' : statusLabels[st] }))}
              onChange={(st) => void changeStatus(st)}
              disabled={!statusAllowed || busyStatus !== null}
            />
          </View>
          {showReminders ? (
            <View style={styles.flex}>
              <MultiSelectField
                compact
                label="My reminders"
                values={reminders.map(String)}
                options={REMINDER_OFFSETS.map((o) => ({ value: String(o), label: reminderLabels[o] }))}
                summary={reminderSummary}
                helper="Only you see these. Everyone involved sets their own."
                onChange={(values) => void saveReminders(values.map(Number) as ReminderOffset[])}
              />
            </View>
          ) : null}
        </View>
        {showReminders && reminders.length > 0 ? <ReminderHint /> : null}
        {statusAllowed ? null : (
          <AppText variant="caption" color={colors.textSecondary}>
            {item.picUid === uid
              ? 'Accept first, then you can change the status.'
              : `Only the PIC, ${byUid.get(item.picUid)?.fullName ?? former(byUid, 'a former team member')}, can change the status.`}
          </AppText>
        )}
        {canTickMine(item, uid) ? (
          <SecondaryButton
            compact
            label={mineDone ? 'Untick my part' : 'Mark my part done'}
            icon={mineDone ? 'undo' : 'check'}
            onPress={toggleMine}
            loading={tickBusy}
          />
        ) : null}
        {mineDone && isOpen(item.status) ? (
          <AppText variant="caption" color={colors.successText}>
            You ticked your part done. It moves to Done in your own list.
          </AppText>
        ) : null}
      </Card>
      <FormMessage message={message?.text ?? null} tone={message?.tone} />

      {clientName || clientPhone ? (
        <Card style={styles.pinCard}>
          <View style={styles.line}>
            <MaterialIcons name="person-outline" size={20} color={colors.textSecondary} aria-hidden />
            <View style={styles.flex}>
              <AppText variant="caption" color={colors.textSecondary} accessibilityRole="header">
                Client
              </AppText>
              <AppText variant="label" numberOfLines={1}>
                {clientName ?? clientPhone}
              </AppText>
              {clientName && clientPhone ? (
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                  {clientPhone}
                </AppText>
              ) : null}
            </View>
            {client ? (
              <RoundAction icon="open-in-new" label="Open client" onPress={() => router.push({ pathname: '/client/[id]', params: { id: client.id } })} />
            ) : null}
            {call ? <RoundAction icon="call" label="Call" onPress={() => open(call)} /> : null}
            {whatsapp ? <RoundAction icon="chat" label="WhatsApp" onPress={() => open(whatsapp)} /> : null}
          </View>
        </Card>
      ) : null}

      {item.notes ? (
        <Card style={styles.card}>
          <AppText variant="h3" accessibilityRole="header">
            Notes
          </AppText>
          <LinkText
            variant="body"
            text={item.notes}
            onLinkError={() => setMessage({ text: 'Could not open that link on this device.', tone: 'error' })}
          />
        </Card>
      ) : null}

      {!canComment(item, uid) ? null : (
        <CommentsCard
          orgId={org.id}
          item={item}
          uid={uid}
          byUid={byUid}
          timeZone={org.timeZone}
          now={now}
          jump={jump}
          onJump={(card) => screenRef.current?.reveal(card)}
          onJumpEnd={() => setJump(null)}
          onLayout={(e) => commentsY.set(e.nativeEvent.layout.y)}
        />
      )}

      {org.ownerUid === uid && !item.legacy && isLeftBehind(item, byUid) ? (
        <AppText variant="caption" color={colors.textSecondary}>
          The person who created this is no longer in the team. As the Owner, you can delete it.
        </AppText>
      ) : null}
      {canDeleteItem(item, uid, { ownerUid: org.ownerUid, byUid }) ? (
        <TextButton label="Delete item" icon="delete-outline" onPress={remove} />
      ) : null}
    </Screen>
  );
}

const shortReminder: Record<ReminderOffset, string> = {
  0: 'At the time',
  10: '10 min before',
  30: '30 min before',
  60: '1 hour before',
  1440: '1 day before',
};

function DetailLine({ icon, text, color }: { icon: IconName; text: string; color?: string }) {
  const colors = useColors();
  return (
    <View style={styles.line}>
      <MaterialIcons name={icon} size={16} color={color ?? colors.textSecondary} aria-hidden />
      <AppText variant="caption" color={color ?? colors.textSecondary} style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

function CommentsButton({ count, onPress }: { count: number; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `Go to comments, ${count} new` : 'Go to comments'}
      style={({ pressed }) => [styles.commentsButton, { backgroundColor: pressed ? colors.primaryLight : 'transparent' }]}
    >
      <MaterialIcons name="chat-bubble-outline" size={22} color={colors.primary} aria-hidden />
      {count > 0 ? (
        <View style={[styles.commentsBadge, { backgroundColor: colors.primary, borderColor: colors.surface }]}>
          <AppText variant="caption" color={colors.textOnPrimary} maxFontSizeMultiplier={1} style={styles.commentsCount}>
            {count > 99 ? '99+' : count}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  pinCard: {
    gap: spacing.sm,
    padding: spacing.md,
  },
  titleTile: {
    padding: spacing.md,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
  tileGap: {
    height: spacing.xs,
  },
  detailsCard: {
    marginTop: -(spacing.lg + spacing.xs),
    paddingTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  commentsButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    marginVertical: -6,
    marginRight: -spacing.sm,
    borderRadius: layout.minTouchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentsBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentsCount: {
    fontSize: 11,
    lineHeight: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  typeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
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
