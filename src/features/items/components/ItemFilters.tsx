import { MaterialIcons } from '@expo/vector-icons';
import { startTransition, useOptimistic, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, DropdownPill } from '@/components';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { WHEN_FILTERS, whenLabels, type ItemFilters, type TypeFilter } from '../filters';
import { ITEM_TYPES, typeLabels } from '../logic';
import type { Scope } from '../taskList';

export type ListView = 'open' | 'closed';

export const TYPE_OPTIONS: readonly { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All types' },
  ...ITEM_TYPES.map((t) => ({ value: t, label: `${typeLabels[t]}s` })),
];
const WHEN_OPTIONS = WHEN_FILTERS.map((w) => ({ value: w, label: whenLabels[w] }));

type SegmentProps<T extends string> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: ComponentProps<typeof MaterialIcons>['name'] }[];
  onChange: (value: T) => void;
  small?: boolean;
  stretch?: boolean;
};

export function Segmented<T extends string>({ label, value, options, onChange, small, stretch }: SegmentProps<T>) {
  const colors = useColors();
  const styles = useStyles();
  const [shown, setShown] = useOptimistic(value);
  const pick = (next: T) => {
    if (next === shown) return;
    startTransition(() => {
      setShown(next);
      onChange(next);
    });
  };
  return (
    <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const selected = o.value === shown;
        return (
          <Pressable
            key={o.value}
            onPress={() => pick(o.value)}
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={o.label}
            style={[styles.touch, { marginVertical: -(layout.minTouchTarget - (small ? 30 : 38)) / 2 }, stretch && styles.segmentStretch]}
          >
            <View style={[styles.segmentItem, small && styles.segmentSmall, stretch && styles.segmentTight, o.icon && styles.segmentIcon, selected && styles.segmentSelected]}>
              {o.icon ? (
                <MaterialIcons name={o.icon} size={20} color={selected ? colors.textOnPrimary : colors.textSecondary} aria-hidden />
              ) : (
                <AppText variant={small ? 'caption' : 'label'} color={selected ? colors.textOnPrimary : colors.textSecondary} numberOfLines={1}>
                  {o.label}
                </AppText>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const SCOPES: readonly { value: Scope; label: string }[] = [
  { value: 'mine', label: 'My tasks' },
  { value: 'team', label: 'Team tasks' },
];

type BarProps = {
  scope: Scope;
  onScope: (scope: Scope) => void;
  view: ListView;
  filters: ItemFilters;
  onView: (view: ListView) => void;
  onFilters: (filters: ItemFilters) => void;
};

export function FilterBar({ scope, onScope, view, filters, onView, onFilters }: BarProps) {
  const styles = useStyles();
  return (
    <View style={styles.bar}>
      <View style={styles.barInner}>
        <Segmented stretch label="Whose tasks" value={scope} options={SCOPES} onChange={onScope} />
        <View style={styles.row}>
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
          <DropdownPill
            label="Type"
            icon="filter-list"
            value={filters.type}
            options={TYPE_OPTIONS}
            active={filters.type !== 'all'}
            onChange={(type) => onFilters({ ...filters, type })}
          />
          <DropdownPill
            label="When"
            icon="event"
            value={filters.when}
            options={WHEN_OPTIONS}
            active={filters.when !== 'any'}
            onChange={(when) => onFilters({ ...filters, when })}
          />
        </View>
      </View>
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
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  segment: {
    flexDirection: 'row',
    padding: 3,
    gap: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  touch: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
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
  segmentStretch: {
    flex: 1,
  },
  segmentTight: {
    paddingHorizontal: spacing.xs,
  },
  segmentIcon: {
    minWidth: 44,
    paddingHorizontal: spacing.sm,
  },
  segmentSelected: {
    backgroundColor: colors.primary,
  },
}));
