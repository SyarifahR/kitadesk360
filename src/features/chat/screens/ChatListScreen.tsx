import { router } from 'expo-router';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText, Avatar, Card, FormMessage, GradientHeader, IconCircle, Screen } from '@/components';
import { displayJobTitle } from '@/features/auth/logic';
import { dayLabel } from '@/features/items/logic';
import { useMembers } from '@/features/organisation/useMembers';
import { useNow } from '@/lib/useNow';
import { formatIn } from '@/lib/zone';
import { useChat } from '@/store/chat';
import { useSession } from '@/store/session';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { former } from '@/features/organisation/former';
import { UnreadBadge } from '../components/UnreadBadge';
import { directConversations, peopleToMessage, previewOf, TEAM, type ChatChannel } from '../logic';
import { useTeamUnread } from '../useUnread';

type RowProps = {
  title: string;
  subtitle: string;
  when?: string | null;
  unread?: number;
  photo?: string | null;
  team?: boolean;
  onPress: () => void;
};

function ChatRow({ title, subtitle, when, unread = 0, photo, team = false, onPress }: RowProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}${unread > 0 ? `, ${unread} unread` : ''}. ${subtitle}${when ? `, ${when}` : ''}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {team ? <IconCircle icon="groups" size={24} /> : <Avatar name={title} photo={photo} size={44} />}
      <View style={styles.text}>
        <AppText variant="label" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="bodySmall" color={unread > 0 ? colors.textPrimary : colors.textSecondary} numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      <View style={styles.side}>
        {when ? (
          <AppText variant="caption" color={unread > 0 ? colors.primary : colors.textSecondary}>
            {when}
          </AppText>
        ) : null}
        <UnreadBadge count={unread} />
      </View>
    </Pressable>
  );
}

export function ChatListScreen() {
  const colors = useColors();
  const styles = useStyles();
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  const { members, byUid } = useMembers(org?.id ?? null);
  const team = useChat((s) => s.team);
  const direct = useChat((s) => s.direct);
  const error = useChat((s) => s.error);
  const teamUnread = useTeamUnread();
  const now = useNow();

  if (!org || !uid) return null;

  const open = (id: string) => router.push({ pathname: '/chat/[id]', params: { id } });
  const whenOf = (channel: ChatChannel) => {
    if (channel.lastAt === null) return 'Now';
    const day = dayLabel(channel.lastAt, org.timeZone, now);
    return day === 'Today' ? formatIn(channel.lastAt, org.timeZone, 'h:mm a') : day;
  };
  const conversations = directConversations(direct ?? [], uid);
  const others = members && direct ? peopleToMessage(members, direct, uid) : [];
  const loading = !error && (team === undefined || direct === undefined || members === null);

  return (
    <Screen bottomInset={false} header={<GradientHeader title="Chat" subtitle="Your team channel and direct messages." />}>
      <FormMessage message={error ? 'Could not load your chats. Check your connection and open the app again.' : null} />
      {loading ? (
        <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading chats" />
      ) : (
        <>
          <Card style={styles.list}>
            <ChatRow
              team
              title="Team channel"
              subtitle={team ? previewOf(team, uid, byUid) : `Everyone in ${org.name}. Say hello!`}
              when={team ? whenOf(team) : null}
              unread={teamUnread}
              onPress={() => open(TEAM)}
            />
          </Card>
          {conversations.length > 0 ? (
            <Card style={styles.list}>
              <AppText variant="h3" accessibilityRole="header" style={styles.heading}>
                Direct messages
              </AppText>
              {conversations.map(({ key, channel, unread }) => {
                const person = byUid.get(key);
                return channel ? (
                  <ChatRow
                    key={key}
                    title={person?.fullName ?? former(byUid, 'Former member')}
                    photo={person?.photo}
                    subtitle={previewOf(channel, uid, byUid)}
                    when={whenOf(channel)}
                    unread={unread}
                    onPress={() => open(key)}
                  />
                ) : null;
              })}
            </Card>
          ) : null}
          {others.length > 0 ? (
            <Card style={styles.list}>
              <AppText variant="h3" accessibilityRole="header" style={styles.heading}>
                Message someone
              </AppText>
              {others.map((m) => (
                <ChatRow key={m.uid} title={m.fullName} photo={m.photo} subtitle={displayJobTitle(m)} onPress={() => open(m.uid)} />
              ))}
            </Card>
          ) : null}
          <AppText variant="caption" color={colors.textSecondary} align="center">
            Only the two people in a direct message can read it.
          </AppText>
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  list: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  heading: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget + spacing.lg,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  side: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
}));
