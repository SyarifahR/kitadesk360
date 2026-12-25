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
  SaveBar,
  Screen,
  TimeField,
  TextButton,
  TextField,
} from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { loadClient } from '@/features/clients/api';
import { ClientField } from '@/features/clients/components/ClientField';
import type { Client } from '@/features/clients/logic';
import { PeopleField } from '@/features/organisation/components/PeopleField';
import { useMembers } from '@/features/organisation/useMembers';
import { afterRollback, useLiveDraft } from '@/lib/changes';
import { currentPage, goBack, whenOnPage } from '@/lib/navigation';
import { useSession } from '@/store/session';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { former, LEFT_TEAM } from '@/features/organisation/former';
import { createItem, listenToItem, setMyReminders, updateItem } from '../api';
import { UNRANKED } from '../ranking';
import {
  canAssignOthers,
  canEditItem,
  canManageItem,
  canSetStatus,
  changeType,
  dateKey,
  describeChanges,
  draftToFields,
  duplicateDraft,
  addMinutesToTime,
  hasChanges,
  hasClient,
  hasEnd,
  itemFieldsOf,
  itemToDraft,
  ITEM_LIMITS,
  ITEM_TYPES,
  lengthOf,
  newDraft,
  PRIORITIES,
  priorityLabels,
  REMINDER_OFFSETS,
  reminderLabels,
  sameSchedule,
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
  team: 'Everyone in the team can see it. Only you and the PIC can change it.',
  people: 'Only the people involved and the people you choose can see it.',
  private: 'Only you can see it. It stays assigned to you.',
};

const LINKED = [
  ['date', 'startTime', 'endTime'],
  ['picUid', 'memberUids', 'visibility', 'sharedWithUids'],
  ['clientId', 'clientName', 'clientPhone'],
] as const;

type Mode = 'new' | 'edit';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function ItemFormScreen({ mode }: { mode: Mode }) {
  const colors = useColors();
  const params = useLocalSearchParams<{ id?: string; from?: string; type?: string; date?: string; time?: string; client?: string }>();
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);
  const sourceId = mode === 'edit' ? firstParam(params.id) : firstParam(params.from);
  const [source, setSource] = useState<Item | null | undefined>(sourceId ? undefined : null);
  const clientId = mode === 'new' ? firstParam(params.client) : undefined;
  const [client, setClient] = useState<Client | null | undefined>(clientId ? undefined : null);
  const [openedAt] = useState(() => Date.now());

  useEffect(() => {
    if (!org || !clientId) return undefined;
    let current = true;
    loadClient(org.id, clientId).then(
      (found) => current && setClient(found),
      () => current && setClient(null),
    );
    return () => {
      current = false;
    };
  }, [org, clientId]);

  useEffect(() => {
    if (!org || !sourceId) return undefined;
    let done = false;
    const stop = listenToItem(
      org.id,
      sourceId,
      (item, fromCache) => {
        if (done || (item == null && fromCache)) return;
        done = mode === 'new';
        setSource(item);
      },
      () => setSource(null),
    );
    return stop;
  }, [org, sourceId, mode]);

  if (!org || !member || !uid) return null;

  const title = mode === 'edit' ? 'Edit item' : sourceId ? 'Duplicate item' : 'New item';
  const header = (
    <GradientHeader
      title={title}
      subtitle={org.name}
      left={<HeaderIconButton icon="close" label="Cancel" onPress={() => goBack('/items')} />}
    />
  );

  if (source === undefined || client === undefined) {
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
          <EmptyState icon="lock-outline" title="You can't edit this item" message="Only the person who created it and the PIC can edit it." />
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
            ...(canAssignOthers(member.permission) ? {} : { picUid: uid }),
          }
        : {
            ...newDraft({
              type: ITEM_TYPES.includes(requestedType as ItemType) ? (requestedType as ItemType) : 'task',
              now: openedAt,
              timeZone: org.timeZone,
              picUid: uid,
              date: firstParam(params.date),
              time: firstParam(params.time),
            }),
            ...(client ? { clientId: client.id, clientName: client.name, clientPhone: client.phone ?? '' } : {}),
          };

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
        canSetStatus={mode === 'edit' && source ? canSetStatus(source, uid) : false}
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
  canSetStatus: boolean;
};

function ItemForm({ mode, initial, source, orgId, timeZone, uid, canAssign, canManage, canSetStatus: statusAllowed }: FormProps) {
  const colors = useColors();
  const styles = useStyles();
  const { members, byUid } = useMembers(orgId);
  const [saving, setSaving] = useState(false);
  const [openedZone] = useState(timeZone);
  const zone = source ? openedZone : timeZone;
  const [draft, setDraft] = useLiveDraft<Item, ItemDraft>(source, () => initial, (saved) => itemToDraft(saved, zone), LINKED, saving);
  const [length, setLength] = useState<number | null>(null);
  const [errors, setErrors] = useState<ItemErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [today] = useState(() => dateKey(Date.now(), zone));

  const set = <K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) => {
    setMessage(null);
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const changeEnd = (value: string) => {
    setLength(null);
    set('endTime', value);
  };

  const ownPic = source?.picUid ?? uid;
  if (!canAssign && !saving && draft.picUid !== uid && draft.picUid !== ownPic) {
    setDraft((d) => ({ ...d, picUid: ownPic, memberUids: d.memberUids.filter((u) => u !== ownPic) }));
    setMessage(ownPic === uid ? 'Only Leaders can choose another PIC, so you are the PIC now.' : 'Only Leaders can choose another PIC, so the PIC stays the same.');
  }

  const creatorUid = source?.createdBy ?? uid;
  const nameOf = (id: string) => (id === uid ? 'you' : (byUid.get(id)?.fullName ?? 'someone'));
  const fullName = (id: string) => byUid.get(id)?.fullName ?? former(byUid, 'Former team member');
  const involved = useMemo(
    () => [...new Set([creatorUid, draft.picUid, ...draft.memberUids])],
    [creatorUid, draft.picUid, draft.memberUids],
  );

  const save = async () => {
    const found = validateItemDraft(draft, source ? itemToDraft(source, zone) : undefined);
    if (members && draft.picUid !== source?.picUid && !byUid.has(draft.picUid)) found.picUid = LEFT_TEAM;
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setMessage('Please fix the highlighted fields.');
      return;
    }
    const page = currentPage();
    setMessage(null);
    setSaving(true);
    try {
      const editing = mode === 'edit' && source ? source : null;
      const timesKept = editing != null && sameSchedule(draft, itemToDraft(editing, zone));
      const drafted = draftToFields(
        { ...draft, memberUids: draft.memberUids.filter((u) => !members || byUid.has(u) || source?.assigneeUids.includes(u)) },
        zone,
        editing ? editing.sortOrder : UNRANKED,
        creatorUid,
        editing?.declinedUids ?? [],
        editing ?? undefined,
      );
      const computed = timesKept ? { ...drafted, startAt: editing.startAt, endAt: editing.endAt } : drafted;
      const fields =
        editing && !canManage
          ? {
              ...computed,
              picUid: editing.picUid,
              assigneeUids: editing.assigneeUids,
              viewerUids: editing.viewerUids,
              visibility: editing.visibility,
              acceptedUids: editing.acceptedUids,
              doneUids: editing.doneUids,
              rankBy: editing.rankBy,
            }
          : computed;
      const withStatus = editing && !statusAllowed ? { ...fields, status: editing.status } : fields;
      if (mode === 'edit' && source) {
        const before = itemFieldsOf(source);
        if (hasChanges(before, withStatus)) {
          await updateItem(orgId, source, withStatus, uid, describeChanges(before, withStatus, nameOf, timeZone), timeZone);
        }
        whenOnPage(page, () => goBack({ pathname: '/item/[id]', params: { id: source.id } }));
      } else {
        const id = await createItem(orgId, withStatus, uid);
        if (withStatus.assigneeUids.includes(uid) && draft.reminderOffsets.length > 0) {
          await setMyReminders(uid, orgId, id, draft.reminderOffsets).catch(() => undefined);
        }
        whenOnPage(page, () => router.replace({ pathname: '/item/[id]', params: { id } }));
      }
    } catch (error) {
      await afterRollback();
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
            <TimeField
              label={draft.type === 'task' ? 'Due time' : 'Start'}
              value={draft.startTime}
              onChange={(v) => {
                const kept = length ?? lengthOf(draft.startTime, draft.endTime);
                setLength(kept);
                setDraft((d) => ({ ...d, startTime: v, endTime: addMinutesToTime(v, kept) }));
                setErrors((e) => ({ ...e, endTime: undefined }));
              }}
            />
          </View>
          {hasEnd(draft.type) ? (
            <View style={styles.timeField}>
              <TimeField label="End" value={draft.endTime} after={draft.startTime} onChange={changeEnd} error={errors.endTime} />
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
                  aria-checked={draft.visibility === v}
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
                    numberOfLines={2}
                    align="center"
                    style={styles.segmentText}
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
            single
            label="PIC (person in charge)"
            members={members}
            value={draft.picUid ? [draft.picUid] : []}
            onChange={(v) => {
              const pic = v[0] ?? '';
              setDraft((d) => ({ ...d, picUid: pic, memberUids: d.memberUids.filter((u) => u !== pic) }));
              setErrors((e) => ({ ...e, picUid: undefined }));
            }}
            myUid={uid}
            error={errors.picUid}
            helper="The PIC is the only one who can change the status."
          />
        ) : (
          <View style={styles.group}>
            <AppText variant="label">PIC (person in charge)</AppText>
            <AppText variant="body">{draft.picUid === uid ? 'You' : fullName(draft.picUid)}</AppText>
            {canManage ? (
              <AppText variant="caption" color={colors.textSecondary}>
                Leaders can make someone else the PIC.
              </AppText>
            ) : null}
          </View>
        )}
        {draft.visibility === 'private' ? null : canManage ? (
          <PeopleField
            label="People involved"
            members={(members ?? []).filter((m) => m.uid !== draft.picUid)}
            value={draft.memberUids.filter((u) => u !== draft.picUid)}
            onChange={(v) => set('memberUids', v)}
            myUid={uid}
            error={errors.memberUids}
            helper="Each person accepts it, ticks their own part done and sets their own reminders."
          />
        ) : draft.memberUids.length > 0 ? (
          <View style={styles.group}>
            <AppText variant="label">People involved</AppText>
            <AppText variant="body">{draft.memberUids.map((u) => (u === uid ? 'You' : fullName(u))).join(', ')}</AppText>
          </View>
        ) : null}
        {canManage && draft.visibility === 'people' ? (
          <PeopleField
            label="Also visible to"
            members={members}
            value={[...involved, ...draft.sharedWithUids.filter((u) => !involved.includes(u))]}
            onChange={(v) => set('sharedWithUids', v.filter((u) => !involved.includes(u)))}
            myUid={uid}
            lockedUids={involved}
            helper="The creator, the PIC and the people involved can always see it."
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
        {mode === 'edit' && statusAllowed ? (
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

      <Card style={styles.card}>
        {hasClient(draft.type) ? (
          <ClientField
            orgId={orgId}
            uid={uid}
            value={draft}
            onChange={(picked) => {
              setDraft((d) => ({ ...d, ...picked }));
              setErrors((e) => ({ ...e, clientName: undefined, clientPhone: undefined }));
            }}
            nameError={errors.clientName}
            phoneError={errors.clientPhone}
          />
        ) : null}
        {draft.type === 'task' ? null : (
          <TextField
            label="Location"
            value={draft.location}
            onChangeText={(v) => set('location', v)}
            error={errors.location}
            maxLength={ITEM_LIMITS.location}
            placeholder={draft.type === 'meeting' ? 'e.g. Meeting room 2 or Google Meet' : 'e.g. Client office, Petaling Jaya'}
          />
        )}
      </Card>

      <Card style={styles.card}>
        <TextField
          label="Notes"
          value={draft.notes}
          onChangeText={(v) => set('notes', v)}
          error={errors.notes}
          helper="Links you paste (https://… or www.…) can be tapped on the item page."
          maxLength={ITEM_LIMITS.notes}
          multiline
        />
        {mode === 'new' && (draft.visibility === 'private' || draft.picUid === uid || draft.memberUids.includes(uid)) ? (
          <View style={styles.group}>
            <AppText variant="label">My reminders</AppText>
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
              Only for you. Everyone involved sets their own on the item page.
            </AppText>
          </View>
        ) : null}
      </Card>

      <SaveBar saving={saving}>
        <FormMessage message={message} />
        <View style={styles.saveRow}>
          <TextButton label="Cancel" onPress={() => goBack('/items')} style={styles.cancel} />
          <PrimaryButton label={mode === 'edit' ? 'Save changes' : 'Save'} icon="check" onPress={save} loading={saving} style={styles.saveButton} />
        </View>
      </SaveBar>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.lg,
  },
  saveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cancel: {
    alignSelf: 'center',
  },
  saveButton: {
    flex: 1,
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
  segmentText: {
    flexShrink: 1,
  },
  segmentItem: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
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
