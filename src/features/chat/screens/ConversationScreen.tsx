import { MaterialIcons } from '@expo/vector-icons';
import { useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View, type FlatListInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Avatar, Backdrop, EmptyState, FormMessage, GradientHeader, HeaderIconButton } from '@/components';
import { KeyboardLift } from '@/components/keyboard';
import { displayJobTitle, friendlyError } from '@/features/auth/logic';
import { pushBroadcast } from '@/features/notifications/api';
import type { Member, Organisation } from '@/features/organisation/model';
import { useMembers } from '@/features/organisation/useMembers';
import { goBack } from '@/lib/navigation';
import { useAppActive } from '@/lib/useAppActive';
import { useNow } from '@/lib/useNow';
import { useChat } from '@/store/chat';
import { usePush } from '@/store/push';
import { useSession } from '@/store/session';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { deleteMessage, editMessage, markRead, sendMessage } from '../api';
import { Composer } from '../components/Composer';
import { MessageBubble } from '../components/MessageBubble';
import { channelIdOf, newCountFrom, receiptOf, TEAM, threadRows, unreadOf, type ChatMessage, type ThreadRow } from '../logic';
import { useMessages } from '../useMessages';

export function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  if (!org || !uid || !id || id === uid) return null;
  return <Conversation key={`${org.id}:${id}`} org={org} uid={uid} target={id} />;
}

function Conversation({ org, uid, target }: { org: Organisation; uid: string; target: string }) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const focused = useIsFocused();
  const active = useAppActive();
  const listRef = useRef<FlatListInstance>(null);
  const isTeam = target === TEAM;
  const channelId = channelIdOf(target, uid);
  const joinedAt = useSession((s) => s.member?.joinedAt);
  const { members, byUid } = useMembers(org.id);
  const channel = useChat((s) => (isTeam ? s.team : s.direct === undefined ? undefined : (s.direct.find((c) => c.id === channelId) ?? null)));
  const teamRead = useChat((s) => s.teamRead);
  const { messages, more, error, loadingOlder, loadOlder } = useMessages(org.id, channelId);
  const [opened, setOpened] = useState<{ newestId: string; unread: number } | null>(null);
  const [selected, setSelected] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const myRead = isTeam ? teamRead : (channel?.reads[uid] ?? null);
  const readKnown = channel !== undefined && myRead !== undefined;
  const newest = messages?.find((m) => m.createdAt !== null) ?? null;

  if (opened === null && readKnown && newest) {
    setOpened({ newestId: newest.id, unread: unreadOf(channel, myRead, uid, joinedAt) });
  }

  const count = channel?.count ?? 0;
  const settled = channel != null && channel.lastAt !== null;
  const unreadHere = readKnown && settled && opened !== null && count > (myRead?.count ?? 0);

  useEffect(() => {
    if (!unreadHere || !focused || !active) return;
    markRead(org.id, channelId, uid, count).catch(() => undefined);
  }, [unreadHere, focused, active, org.id, channelId, uid, count]);

  useEffect(() => {
    if (!focused) return undefined;
    usePush.getState().setOpenChat(target);
    return () => usePush.getState().setOpenChat(null);
  }, [focused, target]);

  const person = isTeam ? undefined : byUid.get(target);
  const gone = !isTeam && members !== null && !person;
  const title = isTeam ? 'Team channel' : (person?.fullName ?? (gone ? 'Former member' : ''));
  const subtitle = isTeam
    ? members
      ? `${org.name} · ${members.length} ${members.length === 1 ? 'person' : 'people'}`
      : org.name
    : person
      ? displayJobTitle(person)
      : undefined;

  const people = useMemo<Member[]>(() => (members ?? []).filter((m) => m.uid !== uid && (isTeam || m.uid === target)), [members, isTeam, target, uid]);
  const usernames = useMemo(
    () => new Set((members ?? []).filter((m) => isTeam || m.uid === target || m.uid === uid).map((m) => m.username.toLowerCase())),
    [members, isTeam, target, uid],
  );
  const rows = useMemo(
    () => threadRows(messages ?? [], newCountFrom(messages ?? [], opened), org.timeZone, now),
    [messages, opened, org.timeZone, now],
  );
  const receipt = isTeam || !messages || !channel ? null : receiptOf(messages, uid, channel.reads[target] ?? null, count);

  const select = useCallback((message: ChatMessage) => setSelected((before) => (before?.id === message.id ? null : message)), []);
  const linkError = useCallback(() => setProblem('Could not open that link.'), []);

  const changeOf = (message: ChatMessage) => ({
    orgId: org.id,
    channelId,
    messageId: message.id,
    isLast: messages?.[0]?.id === message.id,
  });

  const send = async (text: string, mentions: string[]) => {
    setProblem(null);
    if (editing) {
      const target = editing;
      setEditing(null);
      if (text.trim() === target.text) return;
      try {
        await editMessage(changeOf(target), text, mentions);
      } catch (e) {
        setProblem(`Your change was not saved: "${text.trim()}". ${friendlyError(e)}`);
      }
      return;
    }
    setOpened((before) => (before ? { ...before, unread: 0 } : before));
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
    await sendMessage({ orgId: org.id, channelId, memberUids: [uid, target], uid, text, mentions, started: channel != null });
    pushBroadcast(org.id, {
      topic: isTeam ? 'teamChat' : 'direct',
      toUids: isTeam ? people.map((p) => p.uid) : [target],
      mentions,
      title: 'Team channel',
      text,
      chat: isTeam ? TEAM : uid,
    }).catch(() => undefined);
  };

  const remove = async (message: ChatMessage) => {
    setSelected(null);
    try {
      await deleteMessage(changeOf(message));
    } catch (e) {
      setProblem(friendlyError(e));
    }
  };

  const renderRow = ({ item }: { item: ThreadRow }) => {
    if (item.type !== 'message') {
      const fresh = item.type === 'new';
      return (
        <View style={styles.divider}>
          <View style={[styles.pill, fresh && styles.pillNew]}>
            <AppText variant="caption" color={fresh ? colors.primary : colors.textSecondary}>
              {fresh ? 'New messages' : item.label}
            </AppText>
          </View>
        </View>
      );
    }
    const { message } = item;
    return (
      <MessageBubble
        message={message}
        mine={message.authorUid === uid}
        showAuthor={isTeam}
        first={item.first}
        author={byUid.get(message.authorUid)}
        usernames={usernames}
        timeZone={org.timeZone}
        selected={selected?.id === message.id || editing?.id === message.id}
        receipt={receipt?.id === message.id ? receipt.label : null}
        onSelect={select}
        onLinkError={linkError}
      />
    );
  };

  return (
    <View style={[styles.root, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <Backdrop />
      <View style={styles.header}>
        <GradientHeader
          title={title}
          subtitle={subtitle}
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack('/chat')} />}
          right={person ? <Avatar name={person.fullName} photo={person.photo} size={44} tone="onDark" /> : undefined}
        />
      </View>
      <KeyboardLift style={styles.flex}>
        <View style={styles.thread}>
          {messages === null ? (
            error ? null : <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading messages" style={styles.loading} />
          ) : messages.length === 0 ? (
            <EmptyState
              icon="chat-bubble-outline"
              title="No messages yet"
              message={isTeam ? 'Everyone in your team can read and write here.' : 'Only the two of you can read what you write here.'}
            />
          ) : (
            <FlatList
              ref={listRef}
              inverted
              data={rows}
              keyExtractor={(row) => row.key}
              renderItem={renderRow}
              style={styles.flex}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              onEndReached={() => void loadOlder()}
              onEndReachedThreshold={0.4}
              ListFooterComponent={more || loadingOlder ? <ActivityIndicator color={colors.primary} accessibilityLabel="Loading older messages" style={styles.older} /> : undefined}
              accessibilityLabel="Messages"
            />
          )}
        </View>
        <View style={[styles.bar, { paddingBottom: insets.bottom + spacing.sm }]}>
          <View style={styles.barInner}>
            <FormMessage message={problem ?? (error ? 'Could not load messages. Check your connection.' : null)} />
            {selected && !editing ? (
              <View style={styles.actions}>
                <Action
                  icon="edit"
                  label="Edit"
                  onPress={() => {
                    setEditing(selected);
                    setSelected(null);
                  }}
                />
                <Action icon="delete-outline" label="Delete" danger onPress={() => void remove(selected)} />
                <Action icon="close" label="Cancel" onPress={() => setSelected(null)} />
              </View>
            ) : null}
            {gone ? (
              <AppText variant="bodySmall" color={colors.textSecondary} align="center" style={styles.gone}>
                This person is no longer in the team.
              </AppText>
            ) : (
              <Composer key={editing?.id ?? 'new'} people={people} uid={uid} editing={editing} onCancelEdit={() => setEditing(null)} onSend={send} />
            )}
          </View>
        </View>
      </KeyboardLift>
    </View>
  );
}

function Action({ icon, label, onPress, danger }: { icon: 'edit' | 'delete-outline' | 'close'; label: string; onPress: () => void; danger?: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const color = danger ? colors.errorText : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={icon === 'close' ? label : `${label} message`}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <MaterialIcons name={icon} size={18} color={color} aria-hidden />
      <AppText variant="label" color={color}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    zIndex: 1,
  },
  thread: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.md,
  },
  loading: {
    marginTop: spacing.xxl,
  },
  older: {
    paddingVertical: spacing.md,
  },
  divider: {
    alignItems: 'center',
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillNew: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  bar: {
    paddingTop: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  barInner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: spacing.sm,
  },
  gone: {
    paddingVertical: spacing.md,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.control,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
}));
