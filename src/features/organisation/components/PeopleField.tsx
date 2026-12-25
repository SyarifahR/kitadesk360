import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Avatar, AvatarStack, PrimaryButton } from '@/components';
import { displayJobTitle } from '@/features/auth/logic';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { former } from '../former';
import type { Member } from '../model';

type Props = {
  label: string;
  members: Member[] | null;
  value: string[];
  onChange: (value: string[]) => void;
  myUid: string;
  error?: string;
  helper?: string;
  emptyLabel?: string;
  lockedUids?: string[];
  single?: boolean;
};

export function summarisePeople(uids: string[], nameOf: (uid: string) => string, myUid: string, emptyLabel: string) {
  if (uids.length === 0) return emptyLabel;
  const names = uids.map((u) => (u === myUid ? 'You' : nameOf(u)));
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
}

export function PeopleField({ label, members, value, onChange, myUid, error, helper, emptyLabel = 'Nobody yet', lockedUids = [], single = false }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const byUid = new Map((members ?? []).map((m) => [m.uid, m]));
  const nameOf = (uid: string) => byUid.get(uid)?.fullName ?? former(byUid, 'Former team member');
  const summary = summarisePeople(value, nameOf, myUid, emptyLabel);

  const toggle = (uid: string) => {
    if (lockedUids.includes(uid)) return;
    if (single) {
      onChange([uid]);
      setOpen(false);
      return;
    }
    onChange(value.includes(uid) ? value.filter((u) => u !== uid) : [...value, uid]);
  };

  return (
    <View style={styles.wrapper}>
      <AppText variant="label">{label}</AppText>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={!members}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${summary}${error ? `. ${error}` : ''}`}
        accessibilityHint="Opens a list of team members"
        style={({ pressed }) => [styles.field, pressed && styles.pressed, !!error && styles.errored]}
      >
        {value.length > 0 ? (
          <AvatarStack people={value.map((u) => ({ uid: u, name: nameOf(u), photo: byUid.get(u)?.photo }))} size={26} />
        ) : (
          <MaterialIcons name="person-add-alt" size={22} color={colors.textSecondary} aria-hidden />
        )}
        <AppText variant="body" numberOfLines={1} style={styles.value} color={value.length ? colors.textPrimary : colors.textSecondary}>
          {summary}
        </AppText>
        <MaterialIcons name="expand-more" size={24} color={colors.textSecondary} aria-hidden />
      </Pressable>
      {error || helper ? (
        <AppText variant="caption" color={error ? colors.errorText : colors.textSecondary}>
          {error ?? helper}
        </AppText>
      ) : null}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close list" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.sheetHead}>
            <AppText variant="h3" accessibilityRole="header">
              {label}
            </AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              {single ? 'Choose one' : `${value.length} selected`}
            </AppText>
          </View>
          <ScrollView style={styles.list}>
            {(members ?? []).map((m) => {
              const selected = value.includes(m.uid);
              const locked = lockedUids.includes(m.uid);
              return (
                <Pressable
                  key={m.uid}
                  onPress={() => toggle(m.uid)}
                  disabled={locked}
                  accessibilityRole={single ? 'radio' : 'checkbox'}
                  aria-checked={selected}
                  aria-disabled={locked}
                  accessibilityLabel={m.uid === myUid ? `${m.fullName} (you)` : m.fullName}
                  style={({ pressed }) => [styles.option, pressed && styles.pressed]}
                >
                  <Avatar name={m.fullName} photo={m.photo} size={36} />
                  <View style={styles.optionText}>
                    <AppText variant="label" numberOfLines={1}>
                      {m.uid === myUid ? `${m.fullName} (you)` : m.fullName}
                    </AppText>
                    <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                      {locked ? 'Always included' : displayJobTitle(m)}
                    </AppText>
                  </View>
                  <MaterialIcons
                    name={
                      single
                        ? selected
                          ? 'radio-button-checked'
                          : 'radio-button-unchecked'
                        : selected
                          ? 'check-box'
                          : 'check-box-outline-blank'
                    }
                    size={24}
                    color={selected ? colors.primary : colors.textSecondary}
                    aria-hidden
                  />
                </Pressable>
              );
            })}
          </ScrollView>
          <PrimaryButton label="Done" onPress={() => setOpen(false)} />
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
    maxHeight: '80%',
    width: '100%',
    maxWidth: layout.maxContentWidth,
    marginHorizontal: 'auto',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  list: {
    flexGrow: 0,
  },
  option: {
    minHeight: layout.minTouchTarget + spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
  },
  optionText: {
    flex: 1,
  },
}));
