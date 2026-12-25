import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Avatar } from '@/components';
import type { Member } from '@/features/organisation/model';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { activityVerbs, type Activity } from '../logic';

type Props = { activity: Activity; uid: string; actor?: Member; loading: boolean; when: string; full?: boolean };

export function ActivityRow({ activity: a, uid, actor, loading, when, full }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const name = a.actorUid === uid ? 'You' : (actor?.fullName ?? (loading ? '…' : 'A former member'));
  const gone = a.action === 'delete';
  return (
    <Pressable
      disabled={gone}
      onPress={() => router.push({ pathname: '/item/[id]', params: { id: a.itemId } })}
      accessibilityRole={gone ? 'text' : 'button'}
      accessibilityLabel={`${name} ${activityVerbs[a.action]} ${a.itemTitle}. ${gone || !a.summary ? '' : `${a.summary}. `}${when}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Avatar name={actor?.fullName ?? '?'} photo={actor?.photo} size={32} />
      <View style={styles.flex}>
        <AppText variant="bodySmall" numberOfLines={full ? undefined : 2}>
          <AppText variant="label">{name}</AppText> {activityVerbs[a.action]} <AppText variant="label">{a.itemTitle}</AppText>
        </AppText>
        {a.summary && !gone ? (
          <AppText variant="caption" color={colors.textSecondary} numberOfLines={full ? undefined : 1}>
            {a.summary}
          </AppText>
        ) : null}
        <AppText variant="caption" color={colors.textSecondary}>
          {when}
        </AppText>
      </View>
    </Pressable>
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
