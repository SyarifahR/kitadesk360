import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { AppText, Avatar, Card, EmptyState, FormMessage, GradientHeader, HeaderIconButton, LinkText, Screen, TextButton } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { useMembers } from '@/features/organisation/useMembers';
import { goBack } from '@/lib/navigation';
import { useAppActive } from '@/lib/useAppActive';
import { useNow } from '@/lib/useNow';
import { useSession } from '@/store/session';
import { makeStyles, spacing, useColors } from '@/theme';

import { deleteAnnouncement, listenToAnnouncements, markAnnouncementsRead } from '../api';
import { NewPill } from '../components/NewPill';
import { authorName, canDeletePost, canEditPost, canPost, countNew, isNew, PAGE_SIZE, postedAt, type Announcement } from '../logic';
import { useReader } from '../useNewAnnouncements';

export function AnnouncementsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const org = useSession((s) => s.org);
  const permission = useSession((s) => s.member?.permission ?? null);
  const orgId = org?.id ?? null;
  const reader = useReader();
  const { byUid } = useMembers(orgId);
  const now = useNow();
  const focused = useIsFocused();
  const active = useAppActive();
  const [count, setCount] = useState(PAGE_SIZE);
  const [loaded, setLoaded] = useState<{ posts: Announcement[]; full: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [openedReadAt, setOpenedReadAt] = useState<number | null | undefined>(undefined);
  const [removing, setRemoving] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  if (openedReadAt === undefined && reader.readAt !== undefined) setOpenedReadAt(reader.readAt);

  useEffect(() => {
    if (!orgId) return undefined;
    return listenToAnnouncements(
      orgId,
      count,
      (posts, full) => {
        setLoaded({ posts, full });
        setFailed(false);
      },
      () => setFailed(true),
    );
  }, [orgId, count]);

  const posts = loaded?.posts ?? [];
  const unread = countNew(posts, reader) > 0;

  useEffect(() => {
    if (!unread || !focused || !active || !orgId) return;
    markAnnouncementsRead(orgId, reader.uid).catch(() => undefined);
  }, [unread, focused, active, orgId, reader.uid]);

  if (!org || !reader.uid) return null;

  const mayPost = canPost(permission);

  const remove = async (id: string) => {
    setRemoving(null);
    setProblem(null);
    try {
      await deleteAnnouncement(org.id, id);
    } catch (error) {
      setProblem(friendlyError(error));
    }
  };

  return (
    <Screen
      header={
        <GradientHeader
          title="Announcements"
          subtitle={mayPost ? 'News for the whole team.' : 'News from your Owner and Leaders.'}
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack('/')} />}
          right={mayPost ? <HeaderIconButton icon="add" label="New announcement" onPress={() => router.push('/announcement-form')} /> : undefined}
        />
      }
    >
      <FormMessage message={problem ?? (failed ? 'Could not load announcements. Check your connection.' : null)} />
      {loaded === null ? (
        failed ? null : <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading announcements" />
      ) : posts.length === 0 ? (
        <Card>
          <EmptyState
            icon="campaign"
            title="No announcements yet"
            message={mayPost ? 'Post something the whole team should know.' : 'When your Owner or a Leader posts something, it shows here.'}
            actionLabel={mayPost ? 'Post an announcement' : undefined}
            onAction={mayPost ? () => router.push('/announcement-form') : undefined}
          />
        </Card>
      ) : (
        posts.map((post) => {
          const author = byUid.get(post.authorUid);
          const name = authorName(byUid, post.authorUid);
          const mayEdit = canEditPost(post, reader.uid, permission);
          const mayDelete = canDeletePost(post, reader.uid, permission);
          return (
            <Card key={post.id} style={styles.card}>
              <View style={styles.head}>
                <Avatar name={name} photo={author?.photo} size={36} />
                <View style={styles.flex}>
                  <AppText variant="label" numberOfLines={1}>
                    {name}
                  </AppText>
                  <AppText variant="caption" color={colors.textSecondary}>
                    {postedAt(post, org.timeZone, now)}
                    {post.edited ? ' · edited' : ''}
                  </AppText>
                </View>
                {isNew(post, { ...reader, readAt: openedReadAt }) ? <NewPill /> : null}
              </View>
              <AppText variant="h3" accessibilityRole="header">
                {post.title}
              </AppText>
              <LinkText variant="body" text={post.text} onLinkError={() => setProblem('Could not open that link.')} />
              {removing === post.id ? (
                <View style={styles.confirm}>
                  <AppText variant="bodySmall">Delete this announcement for everyone? This cannot be undone.</AppText>
                  <View style={styles.actions}>
                    <TextButton label="Yes, delete" icon="delete-outline" onPress={() => void remove(post.id)} />
                    <TextButton label="Keep it" onPress={() => setRemoving(null)} />
                  </View>
                </View>
              ) : mayEdit || mayDelete ? (
                <View style={styles.actions}>
                  {mayEdit ? (
                    <TextButton label="Edit" icon="edit" onPress={() => router.push({ pathname: '/announcement-form', params: { id: post.id } })} />
                  ) : null}
                  {mayDelete ? <TextButton label="Delete" icon="delete-outline" onPress={() => setRemoving(post.id)} /> : null}
                </View>
              ) : null}
            </Card>
          );
        })
      )}
      {loaded?.full ? <TextButton label="Show older announcements" onPress={() => setCount((n) => n + PAGE_SIZE)} style={styles.older} /> : null}
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  card: {
    gap: spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginLeft: -spacing.md,
  },
  confirm: {
    gap: spacing.xs,
  },
  older: {
    alignSelf: 'center',
  },
}));
