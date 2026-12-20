import { MaterialIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Chip, PrimaryButton, TextButton } from '@/components';
import type { Member } from '@/features/organisation/model';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import {
  activeFilterCount,
  EMPTY_FILTERS,
  GROUP_BY,
  groupByLabels,
  WHEN_FILTERS,
  whenLabels,
  type GroupBy,
  type ItemFilters,
} from '../filters';
import { ITEM_TYPES, PRIORITIES, priorityLabels, statusLabels, toggleValue, typeLabels, type ItemStatus } from '../logic';

export type Scope = 'mine' | 'team';
export type ListView = 'open' | 'closed';
export type ViewMode = 'list' | 'ranked' | 'board';

const modeOptions = [
  { value: 'list', label: 'List view', icon: 'view-agenda' },
  { value: 'ranked', label: 'Priority list', icon: 'format-list-numbered' },
  { value: 'board', label: 'Board view', icon: 'view-week' },
] as const;

type SegmentProps<T extends string> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: ComponentProps<typeof MaterialIcons>['name'] }[];
  onChange: (value: T) => void;
  small?: boolean;
};

export function Segmented<T extends string>({ label, value, options, onChange, small }: SegmentProps<T>) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={o.label}
            hitSlop={3}
            style={[styles.segmentItem, small && styles.segmentSmall, o.icon && styles.segmentIcon, selected && styles.segmentSelected]}
          >
            {o.icon ? (
              <MaterialIcons name={o.icon} size={20} color={selected ? colors.textOnPrimary : colors.textSecondary} aria-hidden />
            ) : (
              <AppText variant={small ? 'caption' : 'label'} color={selected ? colors.textOnPrimary : colors.textSecondary} numberOfLines={1}>
                {o.label}
              </AppText>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

type BarProps = {
  scope: Scope;
  mode: ViewMode;
  view: ListView;
  filters: ItemFilters;
  groupBy: GroupBy;
  byUid: Map<string, Member>;
  onScope: (scope: Scope) => void;
  onMode: (mode: ViewMode) => void;
  onView: (view: ListView) => void;
  onFilters: (filters: ItemFilters) => void;
  onOpenSheet: () => void;
};

export function FilterBar({ scope, mode, view, filters, groupBy, byUid, onScope, onMode, onView, onFilters, onOpenSheet }: BarProps) {
  const colors = useColors();
  const styles = useStyles();
  const count = activeFilterCount(filters);
  const active: { key: string; label: string; clear: () => void }[] = [
    ...filters.people.map((u) => ({
      key: `p-${u}`,
      label: byUid.get(u)?.fullName ?? 'Former member',
      clear: () => onFilters({ ...filters, people: filters.people.filter((x) => x !== u) }),
    })),
    ...filters.types.map((t) => ({
      key: `t-${t}`,
      label: `${typeLabels[t]}s`,
      clear: () => onFilters({ ...filters, types: filters.types.filter((x) => x !== t) }),
    })),
    ...filters.priorities.map((p) => ({
      key: `pr-${p}`,
      label: priorityLabels[p],
      clear: () => onFilters({ ...filters, priorities: filters.priorities.filter((x) => x !== p) }),
    })),
    ...filters.statuses.map((s) => ({
      key: `s-${s}`,
      label: statusLabels[s],
      clear: () => onFilters({ ...filters, statuses: filters.statuses.filter((x) => x !== s) }),
    })),
    ...(filters.when === 'any'
      ? []
      : [{ key: 'when', label: whenLabels[filters.when], clear: () => onFilters({ ...filters, when: 'any' }) }]),
  ];

  return (
    <View style={styles.bar}>
      <View style={styles.barInner}>
        <View style={styles.row}>
          <Segmented
            label="Whose items"
            value={scope}
            options={[
              { value: 'mine', label: 'Mine' },
              { value: 'team', label: 'Team' },
            ]}
            onChange={onScope}
          />
          <Segmented label="Layout" value={mode} options={modeOptions} onChange={onMode} />
          <View style={styles.spacer} />
          <Pressable
            onPress={onOpenSheet}
            accessibilityRole="button"
            accessibilityLabel={`Filters and grouping${count ? `, ${count} active` : ''}`}
            style={({ pressed }) => [styles.filterButton, count > 0 && styles.filterActive, pressed && styles.filterPressed]}
          >
            <MaterialIcons name="tune" size={22} color={count > 0 ? colors.textOnPrimary : colors.primary} aria-hidden />
            {count > 0 ? (
              <View style={styles.badge}>
                <AppText variant="caption" color={colors.primary} maxFontSizeMultiplier={1}>
                  {count}
                </AppText>
              </View>
            ) : null}
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeRow}>
          {mode === 'list' ? (
            <>
              <Segmented
                small
                label="Show"
                value={view}
                options={[
                  { value: 'open', label: 'Open' },
                  { value: 'closed', label: 'Done' },
                ]}
                onChange={onView}
              />
              <Pressable
                onPress={onOpenSheet}
                accessibilityRole="button"
                accessibilityLabel={`Grouped by ${groupByLabels[groupBy]}. Change grouping`}
                hitSlop={6}
                style={({ pressed }) => [styles.pill, styles.groupPill, pressed && styles.filterPressed]}
              >
                <MaterialIcons name="view-agenda" size={14} color={colors.textSecondary} aria-hidden />
                <AppText variant="caption" color={colors.textSecondary}>
                  By {groupByLabels[groupBy].toLowerCase()}
                </AppText>
              </Pressable>
            </>
          ) : (
            <View style={[styles.pill, styles.groupPill]}>
              <MaterialIcons name={mode === 'ranked' ? 'drag-indicator' : 'open-with'} size={14} color={colors.textSecondary} aria-hidden />
              <AppText variant="caption" color={colors.textSecondary}>
                {mode === 'ranked' ? 'Drag to reorder' : 'Drag cards between columns'}
              </AppText>
            </View>
          )}
          {active.map((a) => (
            <Pressable
              key={a.key}
              onPress={a.clear}
              accessibilityRole="button"
              accessibilityLabel={`Remove filter ${a.label}`}
              hitSlop={6}
              style={({ pressed }) => [styles.pill, styles.activePill, pressed && styles.filterPressed]}
            >
              <AppText variant="caption" color={colors.primary} numberOfLines={1}>
                {a.label}
              </AppText>
              <MaterialIcons name="close" size={14} color={colors.primary} aria-hidden />
            </Pressable>
          ))}
          {active.length > 1 ? (
            <Pressable
              onPress={() => onFilters(EMPTY_FILTERS)}
              accessibilityRole="button"
              accessibilityLabel="Clear all filters"
              hitSlop={6}
              style={({ pressed }) => [styles.pill, pressed && styles.filterPressed]}
            >
              <AppText variant="caption" color={colors.primary}>
                Clear all
              </AppText>
            </Pressable>
          ) : null}
        </ScrollView>
      </View>
    </View>
  );
}

type SheetProps = {
  visible: boolean;
  scope: Scope;
  statuses: ItemStatus[];
  showGroupBy: boolean;
  filters: ItemFilters;
  groupBy: GroupBy;
  members: Member[];
  myUid: string;
  resultCount: number;
  onFilters: (filters: ItemFilters) => void;
  onGroupBy: (groupBy: GroupBy) => void;
  onClose: () => void;
};

export function FilterSheet({ visible, scope, statuses, showGroupBy, filters, groupBy, members, myUid, resultCount, onFilters, onGroupBy, onClose }: SheetProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close filters" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.sheetHead}>
          <AppText variant="h3" accessibilityRole="header">
            {showGroupBy ? 'Filter and group' : 'Filter'}
          </AppText>
          <TextButton label="Reset" onPress={() => onFilters(EMPTY_FILTERS)} />
        </View>
        <ScrollView style={styles.sheetBody} contentContainerStyle={styles.sheetContent}>
          {showGroupBy ? (
            <Section title="Group by">
              <Segmented
                label="Group by"
                value={groupBy}
                options={GROUP_BY.map((g) => ({ value: g, label: groupByLabels[g] }))}
                onChange={onGroupBy}
              />
            </Section>
          ) : null}
          {scope === 'team' ? (
            <Section title="People">
              {members.map((m) => (
                <Chip
                  key={m.uid}
                  label={m.uid === myUid ? `${m.fullName} (you)` : m.fullName}
                  selected={filters.people.includes(m.uid)}
                  onPress={() => onFilters({ ...filters, people: toggleValue(filters.people, m.uid) })}
                  accessibilityLabel={`Person: ${m.fullName}`}
                />
              ))}
            </Section>
          ) : null}
          <Section title="Type">
            {ITEM_TYPES.map((t) => (
              <Chip
                key={t}
                label={`${typeLabels[t]}s`}
                tone={t}
                selected={filters.types.includes(t)}
                onPress={() => onFilters({ ...filters, types: toggleValue(filters.types, t) })}
                accessibilityLabel={`Type: ${typeLabels[t]}s`}
              />
            ))}
          </Section>
          <Section title="When">
            {WHEN_FILTERS.map((w) => (
              <Chip
                key={w}
                label={whenLabels[w]}
                selected={filters.when === w}
                onPress={() => onFilters({ ...filters, when: w })}
                accessibilityLabel={`When: ${whenLabels[w]}`}
              />
            ))}
          </Section>
          <Section title="Priority">
            {PRIORITIES.map((p) => (
              <Chip
                key={p}
                label={priorityLabels[p]}
                tone={p === 'urgent' ? 'error' : p === 'high' ? 'warning' : 'neutral'}
                selected={filters.priorities.includes(p)}
                onPress={() => onFilters({ ...filters, priorities: toggleValue(filters.priorities, p) })}
                accessibilityLabel={`Priority: ${priorityLabels[p]}`}
              />
            ))}
          </Section>
          <Section title="Status">
            {statuses.map((s) => (
              <Chip
                key={s}
                label={statusLabels[s]}
                selected={filters.statuses.includes(s)}
                onPress={() => onFilters({ ...filters, statuses: toggleValue(filters.statuses, s) })}
                accessibilityLabel={`Status: ${statusLabels[s]}`}
              />
            ))}
          </Section>
        </ScrollView>
        <PrimaryButton label={`Show ${resultCount} ${resultCount === 1 ? 'item' : 'items'}`} onPress={onClose} />
      </View>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <AppText variant="label" color={colors.textSecondary}>
        {title}
      </AppText>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: {
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  barInner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  spacer: {
    flex: 1,
  },
  segment: {
    flexDirection: 'row',
    padding: 3,
    gap: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  segmentItem: {
    minHeight: 38,
    minWidth: 56,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  segmentSmall: {
    minHeight: 30,
    minWidth: 48,
    paddingHorizontal: spacing.sm,
  },
  segmentIcon: {
    minWidth: 44,
    paddingHorizontal: spacing.sm,
  },
  segmentSelected: {
    backgroundColor: colors.primary,
  },
  filterButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  filterActive: {
    backgroundColor: colors.primary,
  },
  filterPressed: {
    opacity: 0.8,
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  activeRow: {
    gap: spacing.xs,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  groupPill: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  activePill: {
    backgroundColor: colors.primaryLight,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.scrim,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '85%',
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetBody: {
    flexGrow: 0,
  },
  sheetContent: {
    gap: spacing.lg,
    paddingBottom: spacing.sm,
  },
  section: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
