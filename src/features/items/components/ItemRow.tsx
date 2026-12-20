import { MaterialIcons } from '@expo/vector-icons';
import { format } from 'date-fns';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, AvatarStack } from '@/components';
import type { Member } from '@/features/organisation/model';
import { layout, makeStyles, spacing, typeTone, useColors } from '@/theme';

import {
  formatWhen,
  isOverdue,
  priorityLabels,
  statusLabels,
  typeIcons,
  typeLabels,
  zoned,
  type Item,
} from '../logic';
import { isRanked } from '../ranking';

type Props = {
  item: Item;
  timeZone: string;
  now: number;
  byUid: Map<string, Member>;
  showDate: boolean;
  showPeople: boolean;
  canToggle: boolean;
  busy?: boolean;
  onPress: () => void;
  onToggleDone: () => void;
  onMenu?: () => void;
  trailing?: ReactNode;
  showRanked?: boolean;
  note?: string;
  noteWarning?: boolean;
};

const statusIcon = {
  todo: 'radio-button-unchecked',
  in_progress: 'timelapse',
  done: 'check-circle',
  cancelled: 'cancel',
} as const;

export function timeOnly(item: Pick<Item, 'type' | 'startAt' | 'endAt'>, timeZone: string): string {
  const start = format(zoned(item.startAt, timeZone), 'h:mm a');
  if (item.type === 'task') return `Due ${start}`;
  return item.endAt != null ? `${start} – ${format(zoned(item.endAt, timeZone), 'h:mm a')}` : start;
}

export function ItemRow({ item, timeZone, now, byUid, showDate, showPeople, canToggle, busy, onPress, onToggleDone, onMenu, trailing, showRanked, note, noteWarning }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const tone = typeTone(colors, item.type);
  const overdue = isOverdue(item, now);
  const closed = item.status === 'done' || item.status === 'cancelled';
  const when = showDate ? formatWhen(item, timeZone, now) : timeOnly(item, timeZone);
  const place = item.type === 'appointment' ? [item.clientName, item.location].filter(Boolean).join(' · ') : item.location;
  const flagged = item.priority === 'urgent' || item.priority === 'high';
  const flagColor = item.priority === 'urgent' ? colors.errorText : colors.warningText;
  const people = item.assigneeUids.map((u) => ({ uid: u, name: byUid.get(u)?.fullName ?? '?', photo: byUid.get(u)?.photo }));
  const peopleNames = people.map((p) => p.name).join(', ');
  const statusColor =
    item.status === 'done' ? colors.successText : item.status === 'in_progress' ? colors.primary : colors.textSecondary;

  return (
    <View style={styles.row}>
      <Pressable
        onPress={onToggleDone}
        disabled={!canToggle || busy}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.status === 'done', disabled: !canToggle }}
        accessibilityLabel={canToggle ? `Mark ${item.title} ${item.status === 'done' ? 'not done' : 'done'}` : statusLabels[item.status]}
        style={({ pressed }) => [styles.check, pressed && styles.pressed]}
      >
        <MaterialIcons name={busy ? 'hourglass-empty' : statusIcon[item.status]} size={24} color={statusColor} aria-hidden />
      </Pressable>
      <Pressable
        onPress={onPress}
        onLongPress={onMenu}
        delayLongPress={400}
        accessibilityRole="button"
        accessibilityHint={onMenu ? 'Long-press for more actions.' : undefined}
        accessibilityLabel={[
          `${typeLabels[item.type]}: ${item.title}`,
          when,
          overdue ? 'Overdue' : null,
          flagged ? `${priorityLabels[item.priority]} priority` : null,
          item.status === 'in_progress' ? 'In progress' : null,
          showPeople ? `For ${peopleNames}` : null,
          note ?? null,
        ]
          .filter(Boolean)
          .join('. ')}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <View style={styles.text}>
          <View style={styles.titleRow}>
            <AppText
              variant="label"
              numberOfLines={2}
              color={closed ? colors.textSecondary : colors.textPrimary}
              style={[styles.title, item.status === 'cancelled' && styles.struck]}
            >
              {item.title}
            </AppText>
            {flagged && !closed ? (
              <View style={styles.flag}>
                <MaterialIcons name="flag" size={14} color={flagColor} aria-hidden />
                <AppText variant="caption" color={flagColor}>
                  {priorityLabels[item.priority]}
                </AppText>
              </View>
            ) : null}
          </View>
          <View style={styles.meta}>
            <MaterialIcons name={typeIcons[item.type]} size={14} color={tone.solid} aria-hidden />
            <AppText variant="caption" numberOfLines={1} color={overdue ? colors.errorText : colors.textSecondary} style={styles.metaText}>
              {showRanked && isRanked(item) ? (
              <MaterialIcons name="push-pin" size={12} color={colors.textSecondary} accessibilityLabel="Ranked by hand" />
            ) : null}
            {showRanked && isRanked(item) ? ' ' : ''}
            {overdue ? `Overdue · ${when}` : when}
              {item.status === 'in_progress' ? ' · In progress' : ''}
            </AppText>
          </View>
          {place ? (
            <AppText variant="caption" numberOfLines={1} color={colors.textSecondary}>
              {place}
            </AppText>
          ) : null}
          {note ? (
            <AppText variant="caption" numberOfLines={1} color={noteWarning ? colors.warningText : colors.textSecondary}>
              {note}
            </AppText>
          ) : null}
        </View>
        {showPeople ? <AvatarStack people={people} size={24} /> : null}
        {onMenu ? null : <MaterialIcons name="chevron-right" size={20} color={colors.textSecondary} aria-hidden />}
      </Pressable>
      {onMenu ? (
        <Pressable
          onPress={onMenu}
          accessibilityRole="button"
          accessibilityLabel={`More actions for ${item.title}`}
          style={({ pressed }) => [styles.more, pressed && styles.pressed]}
        >
          <MaterialIcons name="more-vert" size={22} color={colors.textSecondary} aria-hidden />
        </Pressable>
      ) : null}
      {trailing}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  more: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    width: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: spacing.md - 2,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: layout.minTouchTarget + spacing.md,
    paddingVertical: spacing.md,
    paddingRight: spacing.sm,
  },
  text: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  flag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingTop: 1,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    flex: 1,
  },
}));
