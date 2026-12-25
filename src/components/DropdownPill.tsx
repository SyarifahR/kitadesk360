import { MaterialIcons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { type HostInstance, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { AppText } from './AppText';
import type { IconName } from './Button';
import { selectedState } from './selectedState';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  icon?: IconName;
  active?: boolean;
};

const MENU_WIDTH = 200;

export function DropdownPill<T extends string>({ label, value, options, onChange, icon, active }: Props<T>) {
  const colors = useColors();
  const styles = useStyles();
  const { width, height } = useWindowDimensions();
  const ref = useRef<HostInstance>(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const selected = options.find((o) => o.value === value)?.label ?? value;
  const maxMenuHeight = Math.round(height * 0.5);

  const close = () => {
    setOpen(false);
    setAnchor(null);
  };

  const openMenu = () => {
    setOpen(true);
    ref.current?.measureInWindow((x, y, _w, h) => {
      const left = Math.max(spacing.sm, Math.min(x, width - MENU_WIDTH - spacing.sm));
      const room = height - (y + h) - spacing.lg;
      const menuHeight = Math.min(options.length * layout.minTouchTarget + spacing.sm, maxMenuHeight);
      const top = room >= menuHeight ? y + h + spacing.xs : Math.max(spacing.lg, y - menuHeight - spacing.xs);
      setAnchor({ x: left, y: top });
    });
  };

  const choose = (next: T) => {
    close();
    if (next !== value) onChange(next);
  };

  return (
    <>
      <Pressable
        ref={ref}
        onPress={openMenu}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected}`}
        accessibilityHint="Opens a list to choose from"
        hitSlop={4}
        style={({ pressed }) => [styles.pill, active && styles.pillActive, pressed && styles.pillPressed]}
      >
        {icon ? <MaterialIcons name={icon} size={16} color={active ? colors.primary : colors.textSecondary} aria-hidden /> : null}
        <AppText variant="caption" color={active ? colors.primary : colors.textPrimary} numberOfLines={1} style={styles.text}>
          {selected}
        </AppText>
        <MaterialIcons name="expand-more" size={18} color={active ? colors.primary : colors.textSecondary} aria-hidden />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close list" />
        {open ? (
          <View style={[styles.menu, anchor ? { left: anchor.x, top: anchor.y } : styles.measuring, { maxHeight: maxMenuHeight }]} accessibilityLabel={label}>
            <ScrollView bounces={false}>
              {options.map((o) => {
                const isSelected = o.value === value;
                return (
                  <Pressable
                    key={o.value}
                    onPress={() => choose(o.value)}
                    accessibilityRole="button"
                    {...selectedState(isSelected)}
                    accessibilityLabel={o.label}
                    style={({ pressed }) => [styles.option, (pressed || isSelected) && styles.optionSelected]}
                  >
                    <AppText variant="label" color={isSelected ? colors.primary : colors.textPrimary} style={styles.text}>
                      {o.label}
                    </AppText>
                    {isSelected ? <MaterialIcons name="check" size={18} color={colors.primary} aria-hidden /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 36,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 170,
  },
  pillActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  pillPressed: {
    backgroundColor: colors.primaryLight,
  },
  text: {
    flexShrink: 1,
  },
  measuring: {
    opacity: 0,
  },
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    padding: spacing.xs,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: `0 8px 24px ${colors.shadow}`,
  },
  option: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.control,
  },
  optionSelected: {
    backgroundColor: colors.primaryLight,
  },
}));
