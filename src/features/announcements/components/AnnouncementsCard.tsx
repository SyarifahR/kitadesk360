import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText, Card, TextButton } from '@/components';
import { isFeatureEnabled } from '@/config/features';
import type { Member } from '@/features/organisation/model';
import { useAnnouncements } from '@/store/announcements';
import { layout, makeStyles, spacing, useColors } from '@/theme';

import { canPost, homePosts } from '../logic';
import { useReader } from '../useNewAnnouncements';
import { AnnouncementFlipper } from './AnnouncementFlipper';

type Props = { member: Member; byUid: Map<string, Member>; now: number; timeZone: string };

export function AnnouncementsCard({ member, byUid, now, timeZone }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const reader = useReader();
  const posts = useAnnouncements((s) => s.posts);
  const mayPost = canPost(member.permission);
  const shown = homePosts(posts ?? [], reader, now);

  if (!isFeatureEnabled('announcements') || posts === null || (shown.length === 0 && !mayPost)) return null;

  const board = () => router.push('/announcements');

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <AppText variant="h3" accessibilityRole="header" style={styles.flex}>
          Announcements
        </AppText>
        {posts.length > 0 ? <TextButton label="See all" onPress={board} /> : null}
        {posts.length === 0 && mayPost ? <TextButton label="Post one" icon="add" onPress={() => router.push('/announcement-form')} /> : null}
      </View>
      {shown.length === 0 ? (
        <AppText variant="bodySmall" color={colors.textSecondary}>
          {posts.length === 0 ? 'Tell the whole team something. It shows here for everyone.' : 'Nothing new in the last two weeks.'}
        </AppText>
      ) : null}
      {shown.length > 0 ? (
        <AnnouncementFlipper key={shown[0].id} posts={shown} reader={reader} byUid={byUid} now={now} timeZone={timeZone} onOpen={board} />
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles(() => ({
  card: {
    gap: spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.minTouchTarget,
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
}));
