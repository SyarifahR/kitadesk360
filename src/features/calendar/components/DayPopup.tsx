import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, DateField, FormMessage, PrimaryButton, TimeField, type IconName } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import {
  canDeleteItem,
  canEditItem,
  addMinutesToTime,
  formatWhen,
  hasEnd,
  lengthOf,
  scheduleError,
  scheduleOf,
  timeKey,
  typeIcons,
  typeLabels,
  type Item,
  type Schedule,
  type TeamView,
} from '@/features/items/logic';
import { formatTime12 } from '@/features/organisation/logic';
import { layout, makeStyles, radius, spacing, typeTone, useColors } from '@/theme';

import { longDayLabel } from '../logic';

export type DayTarget = { day: string; time?: string; itemId?: string };

type Props = {
  target: DayTarget | null;
  items: Item[];
  findItem: (id: string) => Item | undefined;
  uid: string;
  team: TeamView;
  timeZone: string;
  todayKey: string;
  now: number;
  onClose: () => void;
  onAdd: (day: string, time?: string) => void;
  onOpenDay?: (day: string) => void;
  onOpen: (item: Item) => void;
  onEdit: (item: Item) => void;
  onDelete: (item: Item) => void;
  onReschedule: (item: Item, schedule: Schedule) => Promise<void>;
};

export function DayPopup({ target, onClose, ...rest }: Props) {
  const styles = useStyles();
  return (
    <Modal visible={target != null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close popup" />
      <View style={styles.center}>{target ? <PopupCard target={target} onClose={onClose} {...rest} /> : null}</View>
    </Modal>
  );
}

function PopupCard({
  target,
  items,
  findItem,
  uid,
  team,
  timeZone,
  todayKey,
  now,
  onClose,
  onAdd,
  onOpenDay,
  onOpen,
  onEdit,
  onDelete,
  onReschedule,
}: Props & { target: DayTarget }) {
  const colors = useColors();
  const styles = useStyles();
  const [time, setTime] = useState(target.time);
  const [itemId, setItemId] = useState(target.itemId ?? null);
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [length, setLength] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const item = itemId ? (findItem(itemId) ?? null) : null;

  const run = (action: () => void) => () => {
    onClose();
    action();
  };

  const back = () => {
    setMessage(null);
    setLength(null);
    if (schedule) setSchedule(null);
    else setItemId(null);
  };

  const save = async () => {
    if (!item || !schedule) return;
    const problem = scheduleError(item.type, schedule);
    setMessage(problem);
    if (problem) return;
    setSaving(true);
    try {
      await onReschedule(item, schedule);
      onClose();
    } catch (e) {
      setMessage(friendlyError(e));
      setSaving(false);
    }
  };

  const head = (title: string, caption: string, canGoBack: boolean) => (
    <View style={styles.head}>
      {canGoBack ? <RoundButton icon="arrow-back" label="Back" onPress={back} disabled={saving} /> : null}
      <View style={[styles.flex, !canGoBack && styles.headText]}>
        <AppText variant="label" accessibilityRole="header" numberOfLines={2}>
          {title}
        </AppText>
        <AppText variant="caption" color={colors.textSecondary} numberOfLines={2}>
          {caption}
        </AppText>
      </View>
      <RoundButton icon="close" label="Close" onPress={onClose} />
    </View>
  );

  if (item && schedule) {
    return (
      <View style={styles.card} accessibilityViewIsModal>
        {head('Reschedule', item.title, true)}
        <ScrollView style={styles.items} contentContainerStyle={styles.form}>
          <DateField
            label={item.type === 'task' ? 'Due date' : 'Date'}
            value={schedule.date}
            today={todayKey}
            onChange={(date) => setSchedule({ ...schedule, date })}
          />
          <View style={styles.times}>
            <View style={styles.flex}>
              <TimeField
                compact
                label={item.type === 'task' ? 'Due time' : 'Start'}
                value={schedule.startTime}
                onChange={(startTime) => {
                  setMessage(null);
                  const kept = length ?? lengthOf(schedule.startTime, schedule.endTime);
                  setLength(kept);
                  setSchedule({ ...schedule, startTime, endTime: addMinutesToTime(startTime, kept) });
                }}
              />
            </View>
            {hasEnd(item.type) ? (
              <View style={styles.flex}>
                <TimeField
                  compact
                  label="End"
                  value={schedule.endTime}
                  after={schedule.startTime}
                  onChange={(endTime) => {
                    setMessage(null);
                    setLength(null);
                    setSchedule({ ...schedule, endTime });
                  }}
                />
              </View>
            ) : null}
          </View>
        </ScrollView>
        <View style={styles.form}>
          <FormMessage message={message} />
          <PrimaryButton compact label="Save new time" icon="check" onPress={save} loading={saving} />
        </View>
      </View>
    );
  }

  if (item) {
    const canEdit = canEditItem(item, uid) && !item.legacy;
    const canDelete = canDeleteItem(item, uid, team);
    return (
      <View style={styles.card} accessibilityViewIsModal>
        {head(item.title, `${typeLabels[item.type]} · ${formatWhen(item, timeZone, now)}`, target.itemId == null)}
        <View>
          <ActionRow icon="open-in-new" label="Open" onPress={run(() => onOpen(item))} />
          {canEdit ? <ActionRow icon="event-repeat" label="Reschedule" onPress={() => setSchedule(scheduleOf(item, timeZone))} /> : null}
          {canEdit ? <ActionRow icon="edit" label="Edit" onPress={run(() => onEdit(item))} /> : null}
          {canDelete ? <ActionRow icon="delete-outline" label="Delete" danger onPress={run(() => onDelete(item))} /> : null}
        </View>
        {canEdit && canDelete ? null : (
          <AppText variant="caption" color={colors.textSecondary} style={styles.note}>
            {canEdit
              ? 'Only the person who created this can delete it.'
              : canDelete
                ? 'The person who created this is no longer in the team, so you can delete it.'
                : 'Only the creator and the PIC can reschedule or edit this.'}
          </AppText>
        )}
      </View>
    );
  }

  return (
    <View style={styles.card} accessibilityViewIsModal>
      {head(target.day === todayKey ? `Today, ${longDayLabel(target.day)}` : longDayLabel(target.day), 'What would you like to do?', false)}
      {time ? (
        <View style={styles.time}>
          <TimeField compact label="Time" value={time} onChange={setTime} />
        </View>
      ) : null}
      <View>
        <ActionRow icon="add" label={time ? `Add new at ${formatTime12(time)}` : 'Add new'} onPress={run(() => onAdd(target.day, time))} />
        {onOpenDay ? <ActionRow icon="view-day" label="Open day view" onPress={run(() => onOpenDay(target.day))} /> : null}
      </View>
      {items.length > 0 ? (
        <>
          <AppText variant="caption" color={colors.textSecondary} style={styles.note}>
            Or pick one to reschedule, edit or delete
          </AppText>
          <ScrollView style={styles.items}>
            {items.map((i) => {
              const closed = i.status === 'done' || i.status === 'cancelled';
              const at = formatTime12(timeKey(i.startAt, timeZone));
              return (
                <Pressable
                  key={i.id}
                  onPress={() => setItemId(i.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Choose ${typeLabels[i.type]}: ${i.title}, ${at}`}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <MaterialIcons name={typeIcons[i.type]} size={20} color={typeTone(colors, i.type).solid} aria-hidden />
                  <View style={styles.flex}>
                    <AppText variant="label" numberOfLines={1} style={closed ? styles.closed : null}>
                      {i.title}
                    </AppText>
                    <AppText variant="caption" color={colors.textSecondary}>
                      {at}
                    </AppText>
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color={colors.textSecondary} aria-hidden />
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      ) : null}
    </View>
  );
}

function RoundButton({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.round, pressed && styles.pressed]}
    >
      <MaterialIcons name={icon} size={22} color={colors.textSecondary} aria-hidden />
    </Pressable>
  );
}

function ActionRow({ icon, label, onPress, danger }: { icon: IconName; label: string; onPress: () => void; danger?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <MaterialIcons name={icon} size={22} color={danger ? colors.errorText : colors.primary} aria-hidden />
      <AppText variant="body" color={danger ? colors.errorText : colors.textPrimary} style={styles.flex}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.scrim,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    pointerEvents: 'box-none',
  },
  card: {
    width: '100%',
    maxWidth: 340,
    maxHeight: '80%',
    paddingVertical: spacing.sm,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    boxShadow: `0 8px 24px ${colors.shadow}`,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    paddingBottom: spacing.xs,
  },
  headText: {
    paddingLeft: spacing.md,
  },
  flex: {
    flex: 1,
  },
  round: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  note: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  items: {
    flexGrow: 0,
    flexShrink: 1,
  },
  time: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
  closed: {
    textDecorationLine: 'line-through',
  },
  form: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.md,
  },
  times: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
}));
