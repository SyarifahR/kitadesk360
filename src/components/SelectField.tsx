import { MaterialIcons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import { TextButton } from './Button';

export type SelectOption<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  error?: string;
};

export function SelectField<T extends string>({ label, value, options, onChange, disabled, error }: Props<T>) {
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
    <View style={styles.wrapper}>
      <AppText variant="label">{label}</AppText>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected}${error ? `. ${error}` : ''}`}
        accessibilityHint="Opens a list to choose from"
        style={({ pressed }) => [
          styles.field,
          pressed && styles.pressed,
          !!error && styles.errored,
          disabled && styles.disabled,
        ]}
      >
        <AppText variant="body" style={styles.value}>
          {selected}
        </AppText>
        <MaterialIcons name="expand-more" size={24} color={colors.textSecondary} aria-hidden />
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
                  accessibilityState={{ selected: isSelected }}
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

const useStyles = makeStyles((colors) => ({
  wrapper: {
    gap: spacing.sm,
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
    alignSelf: 'center',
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
