import { MaterialIcons } from '@expo/vector-icons';
import { addMonths, format, getDay, getDaysInMonth } from 'date-fns';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { TextButton } from './Button';
import { selectedState } from './selectedState';

type Props = {
  label: string;
  value: string;
  today: string;
  onChange: (value: string) => void;
  error?: string;
};

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function parse(value: string): Date | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
}

export function monthCells(month: Date): (number | null)[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (getDay(first) + 6) % 7;
  const days = getDaysInMonth(first);
  const cells: (number | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d += 1) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function DateField({ label, value, today, onChange, error }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const selected = parse(value);
  const [month, setMonth] = useState<Date>(() => {
    const base = selected ?? parse(today) ?? new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const display = selected ? format(selected, 'EEE d MMM yyyy') : 'Pick a date';

  const openPicker = () => {
    const base = selected ?? parse(today) ?? new Date();
    setMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    setOpen(true);
  };

  const pick = (day: number) => {
    onChange(format(new Date(month.getFullYear(), month.getMonth(), day), 'yyyy-MM-dd'));
    setOpen(false);
  };

  const cells = monthCells(month);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <View style={styles.wrapper}>
      <AppText variant="label">{label}</AppText>
      <Pressable
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${display}${error ? `. ${error}` : ''}`}
        accessibilityHint="Opens a calendar"
        style={({ pressed }) => [styles.field, pressed && styles.pressed, !!error && styles.errored]}
      >
        <MaterialIcons name="event" size={22} color={colors.textSecondary} aria-hidden />
        <AppText variant="body" style={styles.value}>
          {display}
        </AppText>
        <MaterialIcons name="expand-more" size={24} color={colors.textSecondary} aria-hidden />
      </Pressable>
      {error ? (
        <AppText variant="caption" color={colors.errorText}>
          {error}
        </AppText>
      ) : null}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close calendar" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.monthRow}>
            <Pressable
              onPress={() => setMonth((m) => addMonths(m, -1))}
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}
            >
              <MaterialIcons name="chevron-left" size={28} color={colors.primary} aria-hidden />
            </Pressable>
            <AppText variant="h3" accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.monthTitle}>
              {format(month, 'MMMM yyyy')}
            </AppText>
            <Pressable
              onPress={() => setMonth((m) => addMonths(m, 1))}
              accessibilityRole="button"
              accessibilityLabel="Next month"
              style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}
            >
              <MaterialIcons name="chevron-right" size={28} color={colors.primary} aria-hidden />
            </Pressable>
          </View>
          <View style={styles.week} aria-hidden>
            {WEEKDAY_LETTERS.map((letter, i) => (
              <View key={i} style={styles.cell}>
                <AppText variant="caption" color={colors.textSecondary}>
                  {letter}
                </AppText>
              </View>
            ))}
          </View>
          {weeks.map((week, w) => (
            <View key={w} style={styles.week}>
              {week.map((day, i) => {
                if (day == null) return <View key={i} style={styles.cell} />;
                const key = format(new Date(month.getFullYear(), month.getMonth(), day), 'yyyy-MM-dd');
                const isSelected = key === value;
                const isToday = key === today;
                return (
                  <View key={i} style={styles.cell}>
                    <Pressable
                      onPress={() => pick(day)}
                      accessibilityRole="button"
                      accessibilityLabel={format(new Date(month.getFullYear(), month.getMonth(), day), 'EEEE d MMMM yyyy')}
                      {...selectedState(isSelected)}
                      style={({ pressed }) => [
                        styles.day,
                        isToday && styles.today,
                        pressed && styles.pressed,
                        isSelected && styles.daySelected,
                      ]}
                    >
                      <AppText variant="body" color={isSelected ? colors.textOnPrimary : colors.textPrimary}>
                        {day}
                      </AppText>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ))}
          <View style={styles.actions}>
            <TextButton
              label="Today"
              onPress={() => {
                onChange(today);
                setOpen(false);
              }}
            />
            <TextButton label="Cancel" onPress={() => setOpen(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrapper: {
    gap: spacing.sm,
  },
  field: {
    minHeight: layout.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.control,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  errored: {
    borderColor: colors.errorText,
  },
  value: {
    flex: 1,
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
    width: '100%',
    maxWidth: layout.maxContentWidth,
    marginHorizontal: 'auto',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  monthTitle: {
    flex: 1,
    textAlign: 'center',
  },
  navButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  week: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
  },
  day: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: {
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  daySelected: {
    backgroundColor: colors.primary,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
}));
