import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Card, TextButton } from '@/components';
import { useMembers } from '@/features/organisation/useMembers';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { listenToMyNotices, markNoticesRead } from '../api';
import type { Notice, NoticeKind } from '../model';

export const noticeVerbs: Record<NoticeKind, string> = {
  assigned: 'asked you to take on',
  accepted: 'accepted',
  declined: 'declined',
  comment: 'commented on',
  rescheduled: 'changed the time of',
  mention: 'mentioned you in',
};

export const noticeQuoted: Record<NoticeKind, boolean> = {
  assigned: false,
  accepted: false,
  declined: true,
  comment: true,
  rescheduled: false,
  mention: true,
};

export const noticeIcons = {
  assigned: 'assignment-ind',
  accepted: 'check-circle-outline',
  declined: 'undo',
  comment: 'chat-bubble-outline',
  rescheduled: 'event',
  mention: 'alternate-email',
} as const satisfies Record<NoticeKind, string>;

type Props = { orgId: string; uid: string };

export function NoticesCard({ orgId, uid }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const { byUid } = useMembers(orgId);
  const [notices, setNotices] = useState<Notice[]>([]);

  useEffect(() => listenToMyNotices(orgId, uid, setNotices, () => setNotices([])), [orgId, uid]);

  if (notices.length === 0) return null;

  const open = (notice: Notice) => {
    markNoticesRead(orgId, [notice.id]).catch(() => undefined);
    router.push({ pathname: '/item/[id]', params: { id: notice.itemId } });
  };

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <AppText variant="h3" accessibilityRole="header" style={styles.flex}>
          For your attention
        </AppText>
        <View style={styles.count}>
          <AppText variant="caption" color={colors.textOnPrimary} maxFontSizeMultiplier={1}>
            {notices.length}
          </AppText>
        </View>
      </View>
      {notices.slice(0, 6).map((n, index) => {
        const from = byUid.get(n.fromUid);
        const name = from?.fullName ?? 'A teammate';
        return (
          <Fragment key={n.id}>
            {index > 0 ? <View style={styles.divider} /> : null}
            <Pressable
              onPress={() => open(n)}
              accessibilityRole="button"
              accessibilityLabel={`${name} ${noticeVerbs[n.kind]} ${n.itemTitle}${n.text ? `: ${n.text}` : ''}`}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View>
                <Avatar name={name} photo={from?.photo} size={36} />
                <View style={[styles.kind, n.kind === 'declined' && styles.kindWarning]}>
                  <MaterialIcons name={noticeIcons[n.kind]} size={12} color={colors.textOnPrimary} aria-hidden />
                </View>
              </View>
              <View style={styles.flex}>
                <AppText variant="bodySmall" numberOfLines={2}>
                  <AppText variant="label">{name}</AppText> {noticeVerbs[n.kind]} <AppText variant="label">{n.itemTitle}</AppText>
                </AppText>
                {n.text && n.kind !== 'accepted' ? (
                  <AppText variant="caption" color={colors.textSecondary} numberOfLines={2}>
                    {noticeQuoted[n.kind] ? `“${n.text}”` : n.text}
                  </AppText>
                ) : null}
              </View>
              <MaterialIcons name="chevron-right" size={20} color={colors.textSecondary} aria-hidden />
            </Pressable>
          </Fragment>
        );
      })}
      <TextButton
        label="Mark all as read"
        icon="done-all"
        onPress={() => markNoticesRead(orgId, notices.map((n) => n.id)).catch(() => undefined)}
      />
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  count: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget + spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.control,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  kind: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  kindWarning: {
    backgroundColor: colors.warningText,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
}));
