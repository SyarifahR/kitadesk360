import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Avatar } from '@/components';
import { listenToActivity } from '@/features/history/api';
import { activityVerbs, agoLabel, recentActivity, type Activity } from '@/features/history/logic';
import type { Member } from '@/features/organisation/model';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { DASHBOARD_ROWS } from '../logic';
import { SectionCard } from './SectionCard';

type Props = {
  title: string;
  orgId: string;
  uid: string;
  mine: boolean;
  byUid: Map<string, Member>;
  now: number;
  timeZone: string;
};

export function ActivityCard({ title, orgId, uid, mine, byUid, now, timeZone }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [list, setList] = useState<Activity[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(
    () =>
      listenToActivity(
        orgId,
        mine ? uid : null,
        (next) => {
          setList(next);
          setFailed(false);
        },
        () => setFailed(true),
      ),
    [orgId, uid, mine],
  );

  const shown = recentActivity(list ?? [], DASHBOARD_ROWS);
  const empty = failed
    ? 'Could not load activity. Check your connection.'
    : list == null
      ? 'Loading…'
      : shown.length === 0
        ? 'Changes to items show here.'
        : null;

  return (
    <SectionCard title={title} empty={empty}>
      {shown.map((a) => {
        const actor = byUid.get(a.actorUid);
        const name = a.actorUid === uid ? 'You' : (actor?.fullName ?? 'A former member');
        const gone = a.action === 'delete';
        const ago = agoLabel(a.createdAt, now, timeZone);
        return (
          <Pressable
            key={a.id}
            disabled={gone}
            onPress={() => router.push({ pathname: '/item/[id]', params: { id: a.itemId } })}
            accessibilityRole={gone ? 'text' : 'button'}
            accessibilityLabel={`${name} ${activityVerbs[a.action]} ${a.itemTitle}. ${gone ? '' : `${a.summary}. `}${ago}`}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Avatar name={actor?.fullName ?? '?'} photo={actor?.photo} size={32} />
            <View style={styles.flex}>
              <AppText variant="bodySmall" numberOfLines={2}>
                <AppText variant="label">{name}</AppText> {activityVerbs[a.action]} <AppText variant="label">{a.itemTitle}</AppText>
              </AppText>
              {a.summary && !gone ? (
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                  {a.summary}
                </AppText>
              ) : null}
              <AppText variant="caption" color={colors.textSecondary}>
                {ago}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </SectionCard>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    minHeight: layout.minTouchTarget,
    paddingVertical: spacing.xs,
    borderRadius: radius.control,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  flex: {
    flex: 1,
  },
}));
