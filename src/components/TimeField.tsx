import { MaterialIcons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatTime12, timeOptions } from '@/features/organisation/logic';
import { joinTime, splitTime, type Period } from '@/lib/clock';
import { layout, makeStyles, maxFontScale, radius, spacing, typography, useColors } from '@/theme';

import { AppText } from './AppText';
import { PrimaryButton, TextButton } from './Button';
import { selectedState } from './selectedState';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  after?: string;
  error?: string;
  compact?: boolean;
};

const PERIODS: Period[] = ['AM', 'PM'];
const SUGGESTION_STEP = 30;

export function TimeField({ label, value, onChange, after, error, compact }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const shown = formatTime12(value);

  return (
    <View style={[styles.wrapper, compact && styles.wrapperCompact]}>
      <AppText variant={compact ? 'caption' : 'label'} color={compact ? colors.textSecondary : undefined}>
        {label}
      </AppText>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shown}${error ? `. ${error}` : ''}`}
        accessibilityHint="Type an exact time or pick a suggestion"
        style={({ pressed }) => [styles.field, compact && styles.fieldCompact, pressed && styles.pressed, !!error && styles.errored]}
      >
        <AppText variant={compact ? 'label' : 'body'} numberOfLines={1} style={styles.flex}>
          {shown}
        </AppText>
        <MaterialIcons name="schedule" size={compact ? 18 : 22} color={colors.textSecondary} aria-hidden />
      </Pressable>
      {error ? (
        <AppText variant="caption" color={colors.errorText}>
          {error}
        </AppText>
      ) : null}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close time picker" />
        {open ? (
          <TimeSheet
            label={label}
            value={value}
            after={after}
            onClose={() => setOpen(false)}
            onPick={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        ) : null}
      </Modal>
    </View>
  );
}

type SheetProps = { label: string; value: string; after?: string; onPick: (value: string) => void; onClose: () => void };

function TimeSheet({ label, value, after, onPick, onClose }: SheetProps) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const start = splitTime(value);
  const [hour, setHour] = useState(start.hour);
  const [minute, setMinute] = useState(start.minute);
  const [period, setPeriod] = useState<Period>(start.period);
  const minuteRef = useRef<TextInputInstance>(null);
  const listRef = useRef<ScrollViewInstance>(null);
  const typed = joinTime(hour, minute, period);

  const all = timeOptions(SUGGESTION_STEP);
  const later = after ? all.filter((o) => o.value > after) : all;
  const options = later.length ? later : all;
  const nearest = Math.max(0, options.findLastIndex((o) => o.value <= value));

  const typeHour = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 2);
    setHour(digits);
    if (Number(digits) > 12) setPeriod('PM');
    if (digits.length === 2 || Number(digits) > 2) minuteRef.current?.focus();
  };

  const submit = () => {
    if (typed) onPick(typed);
  };

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.sm }]}>
      <View style={styles.sheetHead}>
        <AppText variant="h3" accessibilityRole="header" style={styles.flex}>
          {label}
        </AppText>
        <TextButton label="Cancel" onPress={onClose} />
      </View>
      <View style={styles.exact}>
        <TextInput
          value={hour}
          onChangeText={typeHour}
          keyboardType="number-pad"
          inputMode="numeric"
          selectTextOnFocus
          maxLength={2}
          maxFontSizeMultiplier={maxFontScale}
          accessibilityLabel={`${label} hour`}
          style={styles.digits}
        />
        <AppText variant="h3" aria-hidden>
          :
        </AppText>
        <TextInput
          ref={minuteRef}
          value={minute}
          onChangeText={(text) => setMinute(text.replace(/\D/g, '').slice(0, 2))}
          onSubmitEditing={submit}
          keyboardType="number-pad"
          inputMode="numeric"
          returnKeyType="done"
          selectTextOnFocus
          maxLength={2}
          maxFontSizeMultiplier={maxFontScale}
          accessibilityLabel={`${label} minutes`}
          style={styles.digits}
        />
        <View style={styles.periods} accessibilityRole="radiogroup">
          {PERIODS.map((p) => (
            <Pressable
              key={p}
              onPress={() => setPeriod(p)}
              accessibilityRole="radio"
              accessibilityLabel={p}
              aria-checked={period === p}
              style={[styles.period, period === p && styles.periodOn]}
            >
              <AppText variant="label" color={period === p ? colors.textOnPrimary : colors.textPrimary}>
                {p}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>
      <PrimaryButton compact label={typed ? `Set ${formatTime12(typed)}` : 'Type a time, like 10:10'} onPress={submit} disabled={!typed} />
      <AppText variant="caption" color={colors.textSecondary} style={styles.hint}>
        Or pick a suggestion
      </AppText>
      <ScrollView
        ref={listRef}
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        onLayout={() => listRef.current?.scrollTo({ y: Math.max(0, nearest - 1) * layout.minTouchTarget, animated: false })}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onPick(option.value)}
              accessibilityRole="button"
              {...selectedState(selected)}
              style={({ pressed }) => [styles.option, (pressed || selected) && styles.pressed]}
            >
              <AppText variant="body" color={selected ? colors.primary : colors.textPrimary} style={styles.flex}>
                {option.label}
              </AppText>
              {selected ? <MaterialIcons name="check" size={22} color={colors.primary} aria-hidden /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrapper: {
    gap: spacing.sm,
  },
  wrapperCompact: {
    gap: spacing.xs,
  },
  flex: {
    flex: 1,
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
  fieldCompact: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  errored: {
    borderColor: colors.errorText,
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
    height: '75%',
    width: '100%',
    maxWidth: layout.maxContentWidth,
    marginHorizontal: 'auto',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exact: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  digits: {
    ...typography.h2,
    width: 72,
    minHeight: layout.controlHeight,
    textAlign: 'center',
    color: colors.textPrimary,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.control,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: spacing.xs,
  },
  periods: {
    flexDirection: 'row',
    marginLeft: spacing.sm,
    borderRadius: radius.control,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  period: {
    minWidth: layout.minTouchTarget + spacing.xs,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodOn: {
    backgroundColor: colors.primary,
  },
  hint: {
    paddingTop: spacing.xs,
  },
  option: {
    height: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
  },
}));
