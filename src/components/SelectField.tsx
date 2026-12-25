import { MaterialIcons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { TextButton } from './Button';
import { selectedState } from './selectedState';

export type SelectOption<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  error?: string;
  compact?: boolean;
};

export function SelectField<T extends string>({ label, value, options, onChange, disabled, error, compact }: Props<T>) {
  const colors = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const listRef = useRef<ScrollViewInstance>(null);
  const selected = options.find((o) => o.value === value)?.label ?? value;
  const selectedIndex = options.findIndex((o) => o.value === value);

  const scrollToSelected = () => {
    if (selectedIndex <= 2) return;
    listRef.current?.scrollTo({ y: (selectedIndex - 2) * layout.minTouchTarget, animated: false });
  };

  return (
    <View style={[styles.wrapper, compact && styles.wrapperCompact]}>
      <AppText variant={compact ? 'caption' : 'label'} color={compact ? colors.textSecondary : undefined}>
        {label}
      </AppText>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected}${error ? `. ${error}` : ''}`}
        accessibilityHint="Opens a list to choose from"
        style={({ pressed }) => [
          styles.field,
          compact && styles.fieldCompact,
          pressed && styles.pressed,
          !!error && styles.errored,
          disabled && styles.disabled,
        ]}
      >
        <AppText variant={compact ? 'label' : 'body'} numberOfLines={1} style={styles.value}>
          {selected}
        </AppText>
        {disabled ? null : <MaterialIcons name="expand-more" size={compact ? 20 : 24} color={colors.textSecondary} aria-hidden />}
      </Pressable>
      {error ? (
        <AppText variant="caption" color={colors.errorText}>
          {error}
        </AppText>
      ) : null}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close list" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <AppText variant="h3" accessibilityRole="header" style={styles.sheetTitle}>
            {label}
          </AppText>
          <ScrollView ref={listRef} style={styles.list} onLayout={scrollToSelected}>
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  {...selectedState(isSelected)}
                  style={({ pressed }) => [styles.option, (pressed || isSelected) && styles.optionSelected]}
                >
                  <AppText variant="body" color={isSelected ? colors.primary : colors.textPrimary} style={styles.value}>
                    {option.label}
                  </AppText>
                  {isSelected ? <MaterialIcons name="check" size={22} color={colors.primary} aria-hidden /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
          <TextButton label="Cancel" onPress={() => setOpen(false)} />
        </View>
      </Modal>
    </View>
  );
}

type MultiProps<T extends string> = {
  label: string;
  values: readonly T[];
  options: readonly SelectOption<T>[];
  onChange: (values: T[]) => void;
  summary: (values: readonly T[]) => string;
  helper?: string;
  compact?: boolean;
};

export function MultiSelectField<T extends string>({ label, values, options, onChange, summary, helper, compact }: MultiProps<T>) {
  const colors = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const text = summary(values);

  const toggle = (value: T) =>
    onChange(options.map((o) => o.value).filter((v) => (v === value ? !values.includes(v) : values.includes(v))));

  return (
    <View style={[styles.wrapper, compact && styles.wrapperCompact]}>
      <AppText variant={compact ? 'caption' : 'label'} color={compact ? colors.textSecondary : undefined}>
        {label}
      </AppText>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${text}`}
        accessibilityHint="Opens a list to choose from"
        style={({ pressed }) => [styles.field, compact && styles.fieldCompact, pressed && styles.pressed]}
      >
        <AppText variant={compact ? 'label' : 'body'} numberOfLines={1} style={styles.value}>
          {text}
        </AppText>
        <MaterialIcons name="expand-more" size={compact ? 20 : 24} color={colors.textSecondary} aria-hidden />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close list" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <AppText variant="h3" accessibilityRole="header" style={styles.sheetTitle}>
            {label}
          </AppText>
          {helper ? (
            <AppText variant="caption" color={colors.textSecondary} style={styles.sheetTitle}>
              {helper}
            </AppText>
          ) : null}
          <ScrollView style={styles.list}>
            {options.map((option) => {
              const checked = values.includes(option.value);
              return (
                <Pressable
                  key={option.value}
                  onPress={() => toggle(option.value)}
                  accessibilityRole="checkbox"
                  aria-checked={checked}
                  accessibilityLabel={option.label}
                  style={({ pressed }) => [styles.option, (pressed || checked) && styles.optionSelected]}
                >
                  <AppText variant="body" color={checked ? colors.primary : colors.textPrimary} style={styles.value}>
                    {option.label}
                  </AppText>
                  <MaterialIcons
                    name={checked ? 'check-box' : 'check-box-outline-blank'}
                    size={22}
                    color={checked ? colors.primary : colors.textSecondary}
                    aria-hidden
                  />
                </Pressable>
              );
            })}
          </ScrollView>
          <TextButton label="Done" onPress={() => setOpen(false)} />
        </View>
      </Modal>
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
  fieldCompact: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
  },
  field: {
    minHeight: layout.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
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
  disabled: {
    opacity: 0.6,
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
    maxHeight: '75%',
    width: '100%',
    maxWidth: layout.maxContentWidth,
    marginHorizontal: 'auto',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  sheetTitle: {
    paddingHorizontal: spacing.sm,
  },
  list: {
    flexGrow: 0,
  },
  option: {
    height: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
  },
  optionSelected: {
    backgroundColor: colors.primaryLight,
  },
}));
