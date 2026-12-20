import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Chip } from '@/components';
import { colors, itemTypeColors, layout, radius, spacing } from '@/theme';

import { formatWhen, isOverdue, priorityLabels, statusLabels, typeIcons, typeLabels, type Item } from '../logic';

type Props = {
  item: Item;
  timeZone: string;
  now: number;
  assigneeName?: string;
  onPress: () => void;
};

export function ItemRow({ item, timeZone, now, assigneeName, onPress }: Props) {
  const tone = itemTypeColors[item.type];
  const overdue = isOverdue(item, now);
  const when = formatWhen(item, timeZone, now);
  const closed = item.status === 'done' || item.status === 'cancelled';
  const flags = [
    overdue ? 'Overdue' : null,
    item.priority === 'urgent' || item.priority === 'high' ? `${priorityLabels[item.priority]} priority` : null,
    item.status !== 'todo' ? statusLabels[item.status] : null,
  ].filter(Boolean);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${typeLabels[item.type]}: ${item.title}. ${when}${assigneeName ? `. For ${assigneeName}` : ''}${flags.length ? `. ${flags.join(', ')}` : ''}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.bar, { backgroundColor: tone.solid }]} />
      <View style={[styles.icon, { backgroundColor: tone.tint }]}>
        <MaterialIcons name={typeIcons[item.type]} size={20} color={tone.solid} aria-hidden />
      </View>
      <View style={styles.body}>
        <AppText
          variant="label"
          numberOfLines={2}
          color={closed ? colors.textSecondary : colors.textPrimary}
          style={item.status === 'cancelled' ? styles.struck : undefined}
        >
          {item.title}
        </AppText>
        <AppText variant="caption" color={overdue ? colors.errorText : colors.textSecondary} numberOfLines={1}>
          {when}
        </AppText>
        {assigneeName ? (
          <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
            {assigneeName}
          </AppText>
        ) : null}
        {overdue || item.priority === 'urgent' || item.priority === 'high' || item.status !== 'todo' ? (
          <View style={styles.chips}>
            {overdue ? <Chip label="Overdue" tone="error" /> : null}
            {item.priority === 'urgent' ? <Chip label="Urgent" tone="error" /> : null}
            {item.priority === 'high' ? <Chip label="High" tone="warning" /> : null}
            {item.status === 'in_progress' ? <Chip label="In progress" tone="primary" /> : null}
            {item.status === 'done' ? <Chip label="Done" tone="success" /> : null}
            {item.status === 'cancelled' ? <Chip label="Cancelled" tone="neutral" /> : null}
          </View>
        ) : null}
      </View>
      <MaterialIcons name="chevron-right" size={24} color={colors.textSecondary} aria-hidden />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget + spacing.lg,
    paddingVertical: spacing.md,
    paddingRight: spacing.md,
    paddingLeft: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    overflow: 'hidden',
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  bar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: 2,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
});
