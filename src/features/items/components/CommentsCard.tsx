import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, useWindowDimensions, View, type LayoutChangeEvent, type ScrollViewInstance, type TextInputInstance, type ViewInstance } from 'react-native';

import { AppText, Avatar, Card, FormMessage } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import type { Member } from '@/features/organisation/model';
import { formatIn } from '@/lib/zone';
import { layout, makeStyles, maxFontScale, radius, spacing, typography, useColors } from '@/theme';

import { former } from '@/features/organisation/former';
import { addComment, deleteComment, editComment, listenToComments } from '../api';
import {
  dayLabel,
  insertMention,
  involvedUids,
  ITEM_LIMITS,
  COMMENTS_SHOWN,
  LATEST_COMMENT,
  mentionedUids,
  mentionSuggestions,
  validateText,
  type Item,
  type Mentionable,
} from '../logic';
import type { ItemComment } from '../model';

const HIGHLIGHT_MS = 2500;
const NEAR_END = 60;

export type CommentJump = { to: string; key: number };

type Props = {
  orgId: string;
  item: Item;
  uid: string;
  byUid: Map<string, Member>;
  timeZone: string;
  now: number;
  jump?: CommentJump | null;
  onJump?: (card: ViewInstance) => void;
  onJumpEnd?: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
};

export function CommentsCard({ orgId, item, uid, byUid, timeZone, now, jump = null, onJump, onJumpEnd, onLayout }: Props) {
  const colors = useColors();
  const { height } = useWindowDimensions();
  const styles = useStyles();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [comments, setComments] = useState<ItemComment[] | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [selected, setSelected] = useState<ItemComment | null>(null);
  const [editing, setEditing] = useState<ItemComment | null>(null);
  const inputRef = useRef<TextInputInstance>(null);
  const cardRef = useRef<ViewInstance>(null);
  const threadRef = useRef<ViewInstance>(null);
  const rows = useRef(new Map<string, ViewInstance>());
  const atEnd = useRef(true);
  const mineSent = useRef(false);

  useEffect(
    () => listenToComments(orgId, item.id, setComments, () => setError('Could not load comments.')),
    [orgId, item.id],
  );

  const people: Mentionable[] = involvedUids(item)
    .map((u) => byUid.get(u))
    .filter((m): m is Member => m != null)
    .map((m) => ({ uid: m.uid, username: m.username, fullName: m.fullName }));
  const suggestions = mentionSuggestions(text, people, uid);
  const usernames = new Set(people.map((p) => p.username.toLowerCase()));

  const send = async () => {
    const problem = validateText(text, ITEM_LIMITS.comment, 'Write a message first.');
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSending(true);
    try {
      const mentions = mentionedUids(text, people, uid);
      if (!editing) mineSent.current = true;
      if (editing) await editComment(orgId, item, editing, uid, text, mentions);
      else await addComment(orgId, item, uid, text, mentions);
      setText('');
      setEditing(null);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setSending(false);
    }
  };

  const startEdit = (comment: ItemComment) => {
    setSelected(null);
    setEditing(comment);
    setText(comment.text);
    setError(null);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const cancelEdit = () => {
    setEditing(null);
    setText('');
  };

  const remove = async (comment: ItemComment) => {
    setSelected(null);
    try {
      await deleteComment(orgId, item.id, comment);
    } catch (e) {
      setError(friendlyError(e));
    }
  };

  const list = comments ?? [];
  const loaded = comments !== null;
  const highlighted = jump?.to === LATEST_COMMENT ? list.at(-1)?.id : jump?.to;

  const settle = () => {
    if (!highlighted && !atEnd.current && !mineSent.current) return;
    const row = highlighted ? rows.current.get(highlighted) : undefined;
    if (!row || !threadRef.current) {
      scrollRef.current?.scrollToEnd({ animated: false });
      return;
    }
    row.measureLayout(threadRef.current, (_x, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.xl), animated: false }));
  };

  const startJump = useEffectEvent(() => {
    settle();
    if (cardRef.current) onJump?.(cardRef.current);
  });
  const follow = useEffectEvent(settle);
  const lastId = list.at(-1)?.id ?? null;

  useEffect(() => {
    if (!lastId) return undefined;
    const timer = setTimeout(() => {
      follow();
      mineSent.current = false;
    }, 50);
    return () => clearTimeout(timer);
  }, [lastId]);

  const endJump = useEffectEvent(() => onJumpEnd?.());
  const jumpKey = jump?.key ?? null;

  useEffect(() => {
    if (jumpKey === null || !loaded) return undefined;
    startJump();
    const timer = setTimeout(() => endJump(), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [jumpKey, loaded]);

  return (
    <Card ref={cardRef} onLayout={onLayout} style={[styles.card, { maxHeight: Math.round(height * 0.6) }]}>
      <View style={styles.head}>
        <AppText variant="h3" accessibilityRole="header" style={styles.flex}>
          Comments
        </AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          {list.length >= COMMENTS_SHOWN ? `${COMMENTS_SHOWN}+` : list.length}
        </AppText>
      </View>
      <AppText variant="caption" color={colors.textSecondary}>
        Only the people involved see these. Type @ to mention someone.
      </AppText>
      <ScrollView
        ref={scrollRef}
        style={styles.thread}
        nestedScrollEnabled
        onContentSizeChange={settle}
        onScroll={({ nativeEvent: e }) => {
          atEnd.current = e.contentOffset.y + e.layoutMeasurement.height >= e.contentSize.height - NEAR_END;
        }}
        scrollEventThrottle={100}
        accessibilityLabel="Comments"
      >
        <View ref={threadRef} style={styles.threadContent}>
        {comments && list.length === 0 ? (
          <AppText variant="caption" color={colors.textSecondary} style={styles.empty}>
            No comments yet.
          </AppText>
        ) : null}
        {list.map((c) => {
          const author = byUid.get(c.authorUid);
          const mine = c.authorUid === uid;
          const handle = author ? `@${author.username}` : former(byUid, 'Former member');
          const when = c.createdAt
            ? `${dayLabel(c.createdAt, timeZone, now)}, ${formatIn(c.createdAt, timeZone, 'h:mm a')}`
            : 'Sending…';
          const canChange = mine && c.kind === 'comment' && !c.deleted;
          const body = c.deleted ? 'Message deleted' : c.kind === 'decline' ? `Declined: ${c.text}` : c.text;
          return (
            <View
              key={c.id}
              ref={(view) => {
                if (view) rows.current.set(c.id, view);
                else rows.current.delete(c.id);
              }}
              style={[styles.row, mine && styles.rowMine]}
            >
              <Avatar name={author?.fullName ?? '?'} photo={author?.photo} size={24} />
              <Pressable
                onPress={canChange ? () => setSelected(selected?.id === c.id ? null : c) : undefined}
                onLongPress={canChange ? () => setSelected(c) : undefined}
                disabled={!canChange}
                accessibilityRole={canChange ? 'button' : 'text'}
                accessibilityLabel={`${mine ? 'You' : (author?.fullName ?? former(byUid, 'Former member'))}, ${when}${c.edited && !c.deleted ? ', edited' : ''}: ${body}`}
                accessibilityHint={canChange ? 'Shows edit and delete.' : undefined}
                style={[
                  styles.bubble,
                  mine ? styles.bubbleMine : styles.bubbleOther,
                  c.kind === 'decline' && styles.bubbleDecline,
                  (selected?.id === c.id || highlighted === c.id) && styles.bubbleSelected,
                ]}
              >
                <View style={styles.meta}>
                  <AppText variant="caption" color={c.kind === 'decline' ? colors.warningText : colors.primary} numberOfLines={1} style={styles.small}>
                    {mine ? 'You' : handle}
                  </AppText>
                  <AppText variant="caption" color={c.kind === 'decline' ? colors.warningText : colors.textSecondary} style={styles.small}>
                    {when}
                    {c.edited && !c.deleted ? ' · edited' : ''}
                  </AppText>
                </View>
                {c.deleted ? (
                  <AppText variant="bodySmall" color={colors.textSecondary} style={styles.deleted}>
                    This message was deleted
                  </AppText>
                ) : (
                  <AppText variant="bodySmall" color={c.kind === 'decline' ? colors.warningText : colors.textPrimary}>
                    {c.kind === 'decline' ? 'Declined: ' : ''}
                    {c.text.split(/(@[a-z0-9_]+)/gi).map((part, index) =>
                      part.startsWith('@') && usernames.has(part.slice(1).toLowerCase()) ? (
                        <AppText key={index} variant="bodySmall" color={colors.primary} style={styles.mention}>
                          {part}
                        </AppText>
                      ) : (
                        part
                      ),
                    )}
                  </AppText>
                )}
              </Pressable>
            </View>
          );
        })}
        </View>
      </ScrollView>
      {selected ? (
        <View style={styles.actions}>
          <Action icon="edit" label="Edit" onPress={() => startEdit(selected)} />
          <Action icon="delete-outline" label="Delete" danger onPress={() => void remove(selected)} />
          <Action icon="close" label="Cancel" onPress={() => setSelected(null)} />
        </View>
      ) : null}
      {suggestions.length > 0 ? (
        <View style={styles.suggestions} accessibilityLabel="People to mention">
          {suggestions.map((p) => {
            const m = byUid.get(p.uid);
            return (
              <Pressable
                key={p.uid}
                onPress={() => setText((t) => insertMention(t, p.username))}
                accessibilityRole="button"
                accessibilityLabel={`Mention ${p.fullName}`}
                style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
              >
                <Avatar name={p.fullName} photo={m?.photo} size={24} />
                <AppText variant="label" numberOfLines={1}>
                  @{p.username}
                </AppText>
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={1} style={styles.flex}>
                  {p.fullName}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {editing ? (
        <View style={styles.editingBar}>
          <MaterialIcons name="edit" size={14} color={colors.textSecondary} aria-hidden />
          <AppText variant="caption" color={colors.textSecondary} style={styles.flex}>
            Editing your message
          </AppText>
          <Pressable onPress={cancelEdit} accessibilityRole="button" accessibilityLabel="Cancel editing" hitSlop={12}>
            <AppText variant="caption" color={colors.primary}>
              Cancel
            </AppText>
          </Pressable>
        </View>
      ) : null}
      <View style={styles.composer}>
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={(v) => {
            setText(v);
            setError(null);
          }}
          placeholder="Message, type @ to mention"
          placeholderTextColor={colors.textSecondary}
          multiline
          maxLength={ITEM_LIMITS.comment}
          maxFontSizeMultiplier={maxFontScale}
          accessibilityLabel="Write a comment"
          style={styles.input}
        />
        <Pressable
          onPress={() => void send()}
          disabled={sending}
          accessibilityRole="button"
          accessibilityLabel={editing ? 'Save edit' : 'Send comment'}
          style={({ pressed }) => [styles.send, (pressed || sending) && styles.sendPressed]}
        >
          <MaterialIcons name={editing ? 'check' : 'send'} size={20} color={colors.textOnPrimary} aria-hidden />
        </Pressable>
      </View>
      <FormMessage message={error} />
    </Card>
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
      accessibilityLabel={`${label} message`}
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
  card: {
    gap: spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
  thread: {
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 96,
    borderRadius: radius.control,
    backgroundColor: colors.surfaceMuted,
  },
  threadContent: {
    padding: spacing.sm,
    gap: spacing.sm,
  },
  empty: {
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
    maxWidth: '88%',
  },
  rowMine: {
    flexDirection: 'row-reverse',
    alignSelf: 'flex-end',
  },
  bubble: {
    flexShrink: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  bubbleOther: {
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 4,
  },
  bubbleMine: {
    backgroundColor: colors.primaryLight,
    borderBottomRightRadius: 4,
  },
  bubbleDecline: {
    backgroundColor: colors.warningTint,
  },
  bubbleSelected: {
    borderColor: colors.primary,
    boxShadow: `0 0 0 1px ${colors.primary}`,
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.sm,
  },
  small: {
    fontSize: 11,
    lineHeight: 14,
  },
  mention: {
    fontFamily: typography.label.fontFamily,
  },
  deleted: {
    fontStyle: 'italic',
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
  suggestions: {
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
  },
  editingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  input: {
    ...typography.bodySmall,
    flex: 1,
    minHeight: layout.minTouchTarget,
    maxHeight: 120,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderRadius: radius.control,
    backgroundColor: colors.surfaceMuted,
    color: colors.textPrimary,
  },
  send: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: layout.minTouchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  sendPressed: {
    opacity: 0.8,
  },
}));
