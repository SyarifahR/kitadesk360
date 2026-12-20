import { router, useLocalSearchParams } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import {
  AppText,
  Card,
  Chip,
  DateField,
  EmptyState,
  FormMessage,
  GradientHeader,
  HeaderIconButton,
  PrimaryButton,
  Screen,
  SelectField,
  TextButton,
  TextField,
} from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { timeOptions } from '@/features/organisation/logic';
import { PeopleField } from '@/features/organisation/components/PeopleField';
import { useMembers } from '@/features/organisation/useMembers';
import { goBack } from '@/lib/navigation';
import { useSession } from '@/store/session';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { createItem, listenToItem, updateItem } from '../api';
import { UNRANKED } from '../ranking';
import {
  addMinutesToTime,
  canAssignOthers,
  canEditItem,
  canManageItem,
  changeType,
  dateKey,
  describeChanges,
  draftToFields,
  duplicateDraft,
  hasAttendees,
  hasChanges,
  hasClient,
  hasEnd,
  itemFieldsOf,
  itemToDraft,
  ITEM_LIMITS,
  ITEM_TYPES,
  minutesBetween,
  newDraft,
  PRIORITIES,
  priorityLabels,
  REMINDER_OFFSETS,
  reminderLabels,
  STATUSES,
  statusLabels,
  toggleValue,
  typeLabels,
  validateItemDraft,
  VISIBILITIES,
  visibilityLabels,
  type Item,
  type ItemDraft,
  type ItemErrors,
  type ItemType,
  type Visibility,
} from '../logic';

const visibilityIcons = { team: 'groups', people: 'group-add', private: 'lock-outline' } as const satisfies Record<Visibility, string>;
const visibilityShort: Record<Visibility, string> = { team: 'Team', people: 'Chosen people', private: 'Only me' };
const visibilityHelp: Record<Visibility, string> = {
  team: 'Everyone in the team can see it. Only the people involved can change it.',
  people: 'Only the people involved and the people you choose can see it.',
  private: 'Only you can see it. It stays assigned to you.',
};

type Mode = 'new' | 'edit';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function ItemFormScreen({ mode }: { mode: Mode }) {
  const colors = useColors();
  const params = useLocalSearchParams<{ id?: string; from?: string; type?: string; date?: string; time?: string }>();
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);
  const sourceId = mode === 'edit' ? firstParam(params.id) : firstParam(params.from);
  const [source, setSource] = useState<Item | null | undefined>(sourceId ? undefined : null);
  const [openedAt] = useState(() => Date.now());

  useEffect(() => {
    if (!org || !sourceId) return undefined;
    let done = false;
    const stop = listenToItem(
      org.id,
      sourceId,
      (item, fromCache) => {
        if (done || (item == null && fromCache)) return;
        done = true;
        setSource(item);
      },
      () => setSource(null),
    );
    return stop;
  }, [org, sourceId]);

  if (!org || !member || !uid) return null;

  const title = mode === 'edit' ? 'Edit item' : sourceId ? 'Duplicate item' : 'New item';
  const header = (
    <GradientHeader
      title={title}
      subtitle={org.name}
      left={<HeaderIconButton icon="close" label="Cancel" onPress={() => goBack('/items')} />}
    />
  );

  if (source === undefined) {
    return (
      <Screen header={header}>
        <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading item" />
      </Screen>
    );
  }

  if (sourceId && source === null) {
    return (
      <Screen header={header}>
        <Card>
          <EmptyState
            icon="search-off"
            title="Item not found"
            message="It may have been deleted."
            actionLabel="Back to items"
            onAction={() => router.replace('/items')}
          />
        </Card>
      </Screen>
    );
  }

  if (mode === 'edit' && source && !canEditItem(source, uid)) {
    return (
      <Screen header={header}>
        <Card>
          <EmptyState icon="lock-outline" title="You can't edit this item" message="Only the people it is assigned to and the person who created it can edit it." />
        </Card>
      </Screen>
    );
  }

  const requestedType = firstParam(params.type);
  const initial: ItemDraft =
    mode === 'edit' && source
      ? itemToDraft(source, org.timeZone)
      : source
        ? {
            ...duplicateDraft(source, org.timeZone),
            ...(canAssignOthers(member.permission) ? {} : { assigneeUids: [uid] }),
          }
        : newDraft({
            type: ITEM_TYPES.includes(requestedType as ItemType) ? (requestedType as ItemType) : 'task',
            now: openedAt,
            timeZone: org.timeZone,
            assigneeUid: uid,
            date: firstParam(params.date),
            time: firstParam(params.time),
          });

  return (
    <Screen header={header}>
      <ItemForm
        mode={mode}
        initial={initial}
        source={mode === 'edit' ? source : null}
        orgId={org.id}
        timeZone={org.timeZone}
        uid={uid}
        canAssign={canAssignOthers(member.permission)}
        canManage={mode === 'new' || (source ? canManageItem(source, uid) : true)}
      />
    </Screen>
  );
}

type FormProps = {
  mode: Mode;
  initial: ItemDraft;
  source: Item | null;
  orgId: string;
  timeZone: string;
  uid: string;
  canAssign: boolean;
  canManage: boolean;
};

function ItemForm({ mode, initial, source, orgId, timeZone, uid, canAssign, canManage }: FormProps) {
  const colors = useColors();
  const styles = useStyles();
  const { members, byUid } = useMembers(orgId);
  const [draft, setDraft] = useState<ItemDraft>(initial);
  const [errors, setErrors] = useState<ItemErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [today] = useState(() => dateKey(Date.now(), timeZone));

  const set = <K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const creatorUid = source?.createdBy ?? uid;
  const nameOf = (id: string) => (id === uid ? 'you' : (byUid.get(id)?.fullName ?? 'someone'));
  const fullName = (id: string) => byUid.get(id)?.fullName ?? 'Former team member';
  const involved = useMemo(
    () => [...new Set([creatorUid, ...draft.assigneeUids])],
    [creatorUid, draft.assigneeUids],
  );
  const startOptions = timeOptions(15, draft.startTime);
  const endOptions = timeOptions(15, draft.endTime);

  const save = async () => {
    const found = validateItemDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setMessage('Please fix the highlighted fields.');
      return;
    }
    setMessage(null);
    setSaving(true);
    try {
      const editing = mode === 'edit' && source ? source : null;
      const computed = draftToFields(
        draft,
        timeZone,
        editing ? editing.sortOrder : UNRANKED,
        creatorUid,
        editing?.declinedUids ?? [],
        editing ?? undefined,
      );
      const fields =
        editing && !canManage
          ? {
              ...computed,
              assigneeUids: editing.assigneeUids,
              viewerUids: editing.viewerUids,
              visibility: editing.visibility,
              acceptedUids: editing.acceptedUids,
              rankBy: editing.rankBy,
            }
          : computed;
      if (mode === 'edit' && source) {
        const before = itemFieldsOf(source);
        if (hasChanges(before, fields)) {
          await updateItem(orgId, source, fields, uid, describeChanges(before, fields, nameOf, timeZone), timeZone);
        }
        goBack({ pathname: '/item/[id]', params: { id: source.id } });
      } else {
        const id = await createItem(orgId, fields, uid);
        router.replace({ pathname: '/item/[id]', params: { id } });
      }
    } catch (error) {
      setMessage(friendlyError(error));
      setSaving(false);
    }
  };

  return (
    <>
      <Card style={styles.card}>
        <View style={styles.group}>
          <AppText variant="label">Type</AppText>
          <View style={styles.chips}>
            {ITEM_TYPES.map((t) => (
              <Chip
                key={t}
                label={typeLabels[t]}
                tone={t}
                selected={draft.type === t}
                onPress={() => setDraft((d) => changeType(d, t))}
                accessibilityLabel={`Type: ${typeLabels[t]}`}
              />
            ))}
          </View>
        </View>
        <TextField
          label="Title"
          value={draft.title}
          onChangeText={(v) => set('title', v)}
          error={errors.title}
          maxLength={ITEM_LIMITS.title}
          placeholder={
            draft.type === 'appointment' ? 'e.g. Product demo with Syarikat ABC' : draft.type === 'meeting' ? 'e.g. Weekly sales review' : 'e.g. Send quotation'
          }
          returnKeyType="done"
        />
        <DateField
          label={draft.type === 'task' ? 'Due date' : 'Date'}
          value={draft.date}
          today={today}
          onChange={(v) => set('date', v)}
          error={errors.date}
        />
        <View style={styles.timeRow}>
          <View style={styles.timeField}>
            <SelectField
              label={draft.type === 'task' ? 'Due time' : 'Start'}
              value={draft.startTime}
              options={startOptions}
              onChange={(v) => {
                setDraft((d) => {
                  const shift = d.endTime > d.startTime ? minutesBetween(d.startTime, d.endTime) : 60;
                  return { ...d, startTime: v, endTime: addMinutesToTime(v, shift) };
                });
                setErrors((e) => ({ ...e, endTime: undefined }));
              }}
            />
          </View>
          {hasEnd(draft.type) ? (
            <View style={styles.timeField}>
              <SelectField label="End" value={draft.endTime} options={endOptions} onChange={(v) => set('endTime', v)} error={errors.endTime} />
            </View>
          ) : null}
        </View>
      </Card>

      <Card style={styles.card}>
        {canManage ? (
          <View style={styles.group}>
            <AppText variant="label">Who can see it</AppText>
            <View style={styles.segment} accessibilityRole="radiogroup">
              {VISIBILITIES.map((v) => (
                <Pressable
                  key={v}
                  onPress={() => set('visibility', v)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: draft.visibility === v }}
                  accessibilityLabel={`Visible to: ${visibilityLabels[v]}`}
                  style={[styles.segmentItem, draft.visibility === v && styles.segmentSelected]}
                >
                  <MaterialIcons
                    name={visibilityIcons[v]}
                    size={18}
                    color={draft.visibility === v ? colors.textOnPrimary : colors.textSecondary}
                    aria-hidden
                  />
                  <AppText
                    variant="caption"
                    numberOfLines={1}
                    color={draft.visibility === v ? colors.textOnPrimary : colors.textPrimary}
                  >
                    {visibilityShort[v]}
                  </AppText>
                </Pressable>
              ))}
            </View>
            <AppText variant="caption" color={colors.textSecondary}>
              {visibilityHelp[draft.visibility]}
            </AppText>
          </View>
        ) : null}
        {draft.visibility === 'private' ? null : canManage && canAssign ? (
          <PeopleField
            label="Assigned to"
            members={members}
            value={draft.assigneeUids}
            onChange={(v) => set('assigneeUids', v)}
            myUid={uid}
            error={errors.assigneeUids}
            helper="Pick one or more people."
          />
        ) : (
          <View style={styles.group}>
            <AppText variant="label">Assigned to</AppText>
            <AppText variant="body">
              {draft.assigneeUids.map((u) => (u === uid ? 'You' : fullName(u))).join(', ')}
            </AppText>
            {canManage ? (
              <AppText variant="caption" color={colors.textSecondary}>
                Managers can assign items to other people.
              </AppText>
            ) : null}
          </View>
        )}
        {canManage && draft.visibility === 'people' ? (
          <PeopleField
            label="Also visible to"
            members={members}
            value={[...involved, ...draft.sharedWithUids.filter((u) => !involved.includes(u))]}
            onChange={(v) => set('sharedWithUids', v.filter((u) => !involved.includes(u)))}
            myUid={uid}
            lockedUids={involved}
            helper="The creator and the people assigned can always see it."
          />
        ) : null}
        <View style={styles.group}>
          <AppText variant="label">Priority</AppText>
          <View style={styles.chips}>
            {PRIORITIES.map((p) => (
              <Chip
                key={p}
                label={priorityLabels[p]}
                tone={p === 'urgent' ? 'error' : p === 'high' ? 'warning' : 'neutral'}
                selected={draft.priority === p}
                onPress={() => set('priority', p)}
                accessibilityLabel={`Priority: ${priorityLabels[p]}`}
              />
            ))}
          </View>
        </View>
        {mode === 'edit' ? (
          <View style={styles.group}>
            <AppText variant="label">Status</AppText>
            <View style={styles.chips}>
              {STATUSES.map((s) => (
                <Chip
                  key={s}
                  label={statusLabels[s]}
                  selected={draft.status === s}
                  onPress={() => set('status', s)}
                  accessibilityLabel={`Status: ${statusLabels[s]}`}
                />
              ))}
            </View>
          </View>
        ) : null}
      </Card>

      {hasClient(draft.type) || draft.type === 'meeting' ? (
        <Card style={styles.card}>
          {hasClient(draft.type) ? (
            <>
              <TextField
                label="Client name"
                value={draft.clientName}
                onChangeText={(v) => set('clientName', v)}
                error={errors.clientName}
                maxLength={ITEM_LIMITS.clientName}
                autoCapitalize="words"
              />
              <TextField
                label="Client phone"
                value={draft.clientPhone}
                onChangeText={(v) => set('clientPhone', v)}
                error={errors.clientPhone}
                helper="Used for the Call and WhatsApp buttons, e.g. 012-345 6789."
                maxLength={ITEM_LIMITS.clientPhone}
                keyboardType="phone-pad"
              />
            </>
          ) : null}
          <TextField
            label="Location"
            value={draft.location}
            onChangeText={(v) => set('location', v)}
            error={errors.location}
            maxLength={ITEM_LIMITS.location}
            placeholder={draft.type === 'meeting' ? 'e.g. Meeting room 2 or Google Meet' : 'e.g. Client office, Petaling Jaya'}
          />
          {hasAttendees(draft.type) ? (
            <View style={styles.group}>
              <AppText variant="label">Attendees</AppText>
              {members == null ? (
                <ActivityIndicator color={colors.primary} accessibilityLabel="Loading team" />
              ) : (
                <View style={styles.chips}>
                  {members.map((m) => (
                    <Chip
                      key={m.uid}
                      label={m.uid === uid ? `${m.fullName} (you)` : m.fullName}
                      selected={draft.attendeeUids.includes(m.uid)}
                      onPress={() => set('attendeeUids', toggleValue(draft.attendeeUids, m.uid))}
                      accessibilityLabel={`Attendee: ${m.fullName}`}
                    />
                  ))}
                </View>
              )}
            </View>
          ) : null}
        </Card>
      ) : null}

      <Card style={styles.card}>
        <TextField
          label="Notes"
          value={draft.notes}
          onChangeText={(v) => set('notes', v)}
          error={errors.notes}
          maxLength={ITEM_LIMITS.notes}
          multiline
        />
        <View style={styles.group}>
          <AppText variant="label">Reminders</AppText>
          <View style={styles.chips}>
            {REMINDER_OFFSETS.map((o) => (
              <Chip
                key={o}
                label={reminderLabels[o]}
                selected={draft.reminderOffsets.includes(o)}
                onPress={() => set('reminderOffsets', toggleValue(draft.reminderOffsets, o))}
                accessibilityLabel={`Remind ${reminderLabels[o]}`}
              />
            ))}
          </View>
          <AppText variant="caption" color={colors.textSecondary}>
            For the person it is assigned to. Reminder alerts switch on in a coming update.
          </AppText>
        </View>
      </Card>

      <FormMessage message={message} />
      <PrimaryButton label={mode === 'edit' ? 'Save changes' : 'Save'} icon="check" onPress={save} loading={saving} />
      <TextButton label="Cancel" onPress={() => goBack('/items')} disabled={saving} />
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.lg,
  },
  group: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  timeRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  timeField: {
    flex: 1,
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: radius.control,
    backgroundColor: colors.surfaceMuted,
  },
  segmentItem: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.control - 4,
  },
  segmentSelected: {
    backgroundColor: colors.primary,
  },
}));
