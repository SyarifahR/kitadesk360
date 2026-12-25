import { MaterialIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import {
  canDeleteItem,
  canEditItem,
  canRankItem,
  canSetStatus,
  canTickPart,
  isAwaiting,
  statusLabels,
  typeLabels,
  type Item,
  type ItemStatus,
  type TeamView,
} from '../logic';
import { isRanked } from '../ranking';

export type MenuAction =
  | { kind: 'open' }
  | { kind: 'accept' }
  | { kind: 'edit' }
  | { kind: 'status'; status: ItemStatus }
  | { kind: 'mine'; done: boolean }
  | { kind: 'top' }
  | { kind: 'up' }
  | { kind: 'down' }
  | { kind: 'unrank' }
  | { kind: 'delete' };

type Icon = ComponentProps<typeof MaterialIcons>['name'];
type Entry = { key: string; label: string; icon: Icon; action: MenuAction; danger?: boolean };

const statusIcons: Record<ItemStatus, Icon> = {
  todo: 'radio-button-unchecked',
  in_progress: 'timelapse',
  done: 'check-circle',
  cancelled: 'cancel',
};

export type RankContext = { index: number; count: number };

export function menuEntries(item: Item, uid: string, rank: RankContext | null, team: TeamView): Entry[] {
  const entries: Entry[] = [{ key: 'open', label: 'Open', icon: 'open-in-new', action: { kind: 'open' } }];
  if (!item.legacy && isAwaiting(item, uid)) {
    entries.push({ key: 'accept', label: 'Accept', icon: 'check', action: { kind: 'accept' } });
  }
  if (canEditItem(item, uid) && !item.legacy) {
    entries.push({ key: 'edit', label: 'Edit', icon: 'edit', action: { kind: 'edit' } });
  }
  if (canSetStatus(item, uid)) {
    (['todo', 'in_progress', 'done', 'cancelled'] as const)
      .filter((s) => s !== item.status)
      .forEach((s) =>
        entries.push({ key: `s-${s}`, label: `Mark ${statusLabels[s]}`, icon: statusIcons[s], action: { kind: 'status', status: s } }),
      );
  }
  if (canTickPart(item, uid)) {
    const done = item.doneUids.includes(uid);
    entries.push({
      key: 'mine',
      label: done ? 'Untick my part' : 'Mark my part done',
      icon: done ? 'undo' : 'check-circle',
      action: { kind: 'mine', done: !done },
    });
  }
  if (rank && canRankItem(item, uid)) {
    if (rank.index > 0) {
      entries.push({ key: 'top', label: 'Move to top', icon: 'vertical-align-top', action: { kind: 'top' } });
      entries.push({ key: 'up', label: 'Move up', icon: 'arrow-upward', action: { kind: 'up' } });
    }
    if (rank.index < rank.count - 1) {
      entries.push({ key: 'down', label: 'Move down', icon: 'arrow-downward', action: { kind: 'down' } });
    }
    if (isRanked(item)) {
      entries.push({ key: 'unrank', label: 'Sort automatically again', icon: 'auto-fix-high', action: { kind: 'unrank' } });
    }
  }
  if (canDeleteItem(item, uid, team)) {
    entries.push({ key: 'delete', label: 'Delete', icon: 'delete-outline', action: { kind: 'delete' }, danger: true });
  }
  return entries;
}

type Props = {
  item: Item | null;
  uid: string;
  rank: RankContext | null;
  team: TeamView;
  onAction: (item: Item, action: MenuAction) => void;
  onClose: () => void;
};

export function ItemMenu({ item, uid, rank, team, onAction, onClose }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const entries = item ? menuEntries(item, uid, rank, team) : [];

  return (
    <Modal visible={item != null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close menu" />
      {item ? (
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.head}>
            <AppText variant="caption" color={colors.textSecondary}>
              {typeLabels[item.type]}
            </AppText>
            <AppText variant="h3" numberOfLines={2} accessibilityRole="header">
              {item.title}
            </AppText>
          </View>
          <ScrollView style={styles.list}>
            {entries.map((e) => (
              <Pressable
                key={e.key}
                onPress={() => {
                  onClose();
                  onAction(item, e.action);
                }}
                accessibilityRole="button"
                accessibilityLabel={e.label}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <MaterialIcons name={e.icon} size={22} color={e.danger ? colors.errorText : colors.textSecondary} aria-hidden />
                <AppText variant="body" color={e.danger ? colors.errorText : colors.textPrimary}>
                  {e.label}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
  },
  head: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: 2,
  },
  list: {
    flexGrow: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.lg,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
}));
