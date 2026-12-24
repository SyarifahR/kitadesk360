import { MaterialIcons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { router } from 'expo-router';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Avatar, TextButton } from '@/components';
import { noticeVerbs } from '@/features/notifications/logic';
import { useMembers } from '@/features/organisation/useMembers';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { deleteNotices, listenToAllMyNotices, markNoticesRead } from '../api';
import { dayLabel, itemLink, zoned } from '../logic';
import type { Notice } from '../model';
import { noticeIcons, noticeQuoted } from './NoticesCard';

type Props = {
  visible: boolean;
  orgId: string;
  uid: string;
  timeZone: string;
  now: number;
  onClose: () => void;
};

const DURATION = 240;

export function NoticesDrawer({ visible, orgId, uid, timeZone, now, onClose }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelWidth = Math.round(width * 0.8);
  const { byUid } = useMembers(visible ? orgId : null);
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [error, setError] = useState(false);
  const [mounted, setMounted] = useState(visible);
  const progress = useSharedValue(0);
  const seen = useRef<Notice[]>([]);

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!visible) return undefined;
    progress.set(withTiming(1, { duration: DURATION }));
    return listenToAllMyNotices(
      orgId,
      uid,
      (list) => {
        seen.current = list;
        setNotices(list);
        setError(false);
      },
      () => setError(true),
    );
  }, [visible, orgId, uid, progress]);

  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - progress.get()) * panelWidth }] }), [panelWidth]);
  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  const close = (then?: () => void) => {
    const unread = seen.current.filter((n) => !n.read).map((n) => n.id);
    markNoticesRead(orgId, unread).catch(() => undefined);
    const finish = () => {
      setMounted(false);
      setNotices(null);
      onClose();
      then?.();
    };
    progress.set(withTiming(0, { duration: DURATION }));
    setTimeout(finish, DURATION);
  };

  const clearAll = () => {
    const ids = (notices ?? []).map((n) => n.id);
    seen.current = [];
    setNotices([]);
    deleteNotices(orgId, ids).catch(() => setError(true));
  };

  const goTo = (notice: Notice) =>
    close(() => router.push(itemLink(notice.itemId, notice.commentId)));

  if (!mounted) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={() => close()}>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Close notifications" />
      </Animated.View>
      <Animated.View
        style={[styles.panel, { width: panelWidth, paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md }, panelStyle]}
        accessibilityViewIsModal
      >
        <View style={styles.head}>
          <AppText variant="h3" accessibilityRole="header" style={styles.flex}>
            Notifications
          </AppText>
          {notices && notices.length > 0 ? <TextButton label="Clear all" icon="delete-sweep" onPress={clearAll} /> : null}
          <Pressable
            onPress={() => close()}
            accessibilityRole="button"
            accessibilityLabel="Close notifications"
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <MaterialIcons name="close" size={22} color={colors.textSecondary} aria-hidden />
          </Pressable>
        </View>
        {error ? (
          <AppText variant="caption" color={colors.errorText}>
            Could not load notifications. Check your connection.
          </AppText>
        ) : null}
        <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
          {notices && notices.length === 0 ? (
            <View style={styles.empty}>
              <MaterialIcons name="notifications-none" size={36} color={colors.textSecondary} aria-hidden />
              <AppText variant="bodySmall" color={colors.textSecondary}>
                No notifications.
              </AppText>
            </View>
          ) : null}
          {(notices ?? []).map((n, index) => {
            const from = byUid.get(n.fromUid);
            const name = from?.fullName ?? 'A teammate';
            const when = n.createdAt ? `${dayLabel(n.createdAt, timeZone, now)}, ${format(zoned(n.createdAt, timeZone), 'h:mm a')}` : 'Just now';
            return (
              <Fragment key={n.id}>
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={[styles.row, !n.read && styles.unread]}>
                  <Pressable
                    onPress={() => goTo(n)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${n.itemTitle}`}
                    hitSlop={4}
                    style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
                  >
                    <MaterialIcons name="arrow-back" size={18} color={colors.primary} aria-hidden />
                  </Pressable>
                  <View style={styles.flex}>
                    <View style={styles.meta}>
                      <Avatar name={name} photo={from?.photo} size={20} />
                      <MaterialIcons name={noticeIcons[n.kind]} size={14} color={colors.textSecondary} aria-hidden />
                      <AppText variant="caption" color={colors.textSecondary} style={styles.small}>
                        {when}
                      </AppText>
                      {!n.read ? <View style={styles.dot} accessibilityLabel="Unread" /> : null}
                    </View>
                    <AppText variant="bodySmall" numberOfLines={3}>
                      <AppText variant="label">{name}</AppText> {noticeVerbs[n.kind]} <AppText variant="label">{n.itemTitle}</AppText>
                    </AppText>
                    {n.text && n.kind !== 'accepted' ? (
                      <AppText variant="caption" color={colors.textSecondary} numberOfLines={2}>
                        {noticeQuoted[n.kind] ? `“${n.text}”` : n.text}
                      </AppText>
                    ) : null}
                  </View>
                </View>
              </Fragment>
            );
          })}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.scrim,
  },
  panel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderBottomLeftRadius: radius.sheet,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    boxShadow: `-8px 0 24px ${colors.shadow}`,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  flex: {
    flex: 1,
  },
  list: {
    paddingBottom: spacing.lg,
  },
  iconButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingRight: spacing.xs,
    borderRadius: radius.control,
  },
  unread: {
    backgroundColor: colors.primaryLight,
  },
  arrow: {
    width: 36,
    height: 36,
    marginTop: 2,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: 2,
  },
  small: {
    fontSize: 11,
    lineHeight: 14,
    flexShrink: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
}));
