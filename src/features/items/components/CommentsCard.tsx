import { format } from 'date-fns';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AppText, Avatar, Card, FormMessage, SecondaryButton, TextField } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import type { Member } from '@/features/organisation/model';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import { addComment, listenToComments } from '../api';
import { dayLabel, ITEM_LIMITS, validateText, zoned, type Item } from '../logic';
import type { ItemComment } from '../model';

type Props = {
  orgId: string;
  item: Item;
  uid: string;
  byUid: Map<string, Member>;
  timeZone: string;
  now: number;
};

export function CommentsCard({ orgId, item, uid, byUid, timeZone, now }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [comments, setComments] = useState<ItemComment[] | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(
    () =>
      listenToComments(
        orgId,
        item.id,
        setComments,
        () => setError('Could not load comments.'),
      ),
    [orgId, item.id],
  );

  const send = async () => {
    const problem = validateText(text, ITEM_LIMITS.comment, 'Write a comment first.');
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setSending(true);
    try {
      await addComment(orgId, item, uid, text);
      setText('');
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setSending(false);
    }
  };

  return (
    <Card style={styles.card}>
      <AppText variant="h3" accessibilityRole="header">
        Comments
      </AppText>
      {comments && comments.length === 0 ? (
        <AppText variant="bodySmall" color={colors.textSecondary}>
          No comments yet.
        </AppText>
      ) : null}
      {(comments ?? []).map((c) => {
        const author = byUid.get(c.authorUid);
        const name = c.authorUid === uid ? 'You' : (author?.fullName ?? 'Former team member');
        const when = c.createdAt
          ? `${dayLabel(c.createdAt, timeZone, now)}, ${format(zoned(c.createdAt, timeZone), 'h:mm a')}`
          : 'Sending…';
        return (
          <View key={c.id} style={styles.comment}>
            <Avatar name={author?.fullName ?? '?'} photo={author?.photo} size={32} />
            <View style={[styles.bubble, c.kind === 'decline' && styles.declineBubble]}>
              <AppText variant="label">
                {name}
                {c.kind === 'decline' ? ' declined this' : ''}
              </AppText>
              <AppText variant="body">{c.text}</AppText>
              <AppText variant="caption" color={colors.textSecondary}>
                {when}
              </AppText>
            </View>
          </View>
        );
      })}
      <TextField
        label="Add a comment"
        value={text}
        onChangeText={(v) => {
          setText(v);
          setError(null);
        }}
        maxLength={ITEM_LIMITS.comment}
        multiline
        placeholder="Write an update or a question"
      />
      <FormMessage message={error} />
      <SecondaryButton label="Post comment" icon="send" onPress={send} loading={sending} />
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.md,
  },
  comment: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bubble: {
    flex: 1,
    gap: 2,
    padding: spacing.md,
    borderRadius: radius.control,
    backgroundColor: colors.surfaceMuted,
  },
  declineBubble: {
    backgroundColor: colors.warningTint,
  },
}));
