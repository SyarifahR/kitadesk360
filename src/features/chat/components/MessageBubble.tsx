import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Avatar } from '@/components';
import type { Member } from '@/features/organisation/model';
import { formatIn } from '@/lib/zone';
import { makeStyles, radius, spacing, useColors } from '@/theme';

import type { ChatMessage } from '../logic';
import { MessageText } from './MessageText';

type Props = {
  message: ChatMessage;
  mine: boolean;
  showAuthor: boolean;
  first: boolean;
  author: Member | undefined;
  usernames: Set<string>;
  timeZone: string;
  selected: boolean;
  receipt: 'Seen' | 'Sent' | null;
  onSelect: (message: ChatMessage) => void;
  onLinkError: () => void;
};

export const MessageBubble = memo(function MessageBubble({
  message,
  mine,
  showAuthor,
  first,
  author,
  usernames,
  timeZone,
  selected,
  receipt,
  onSelect,
  onLinkError,
}: Props) {
  const colors = useColors();
  const styles = useStyles();
  const name = author?.fullName ?? (usernames.size > 0 ? 'Former member' : '…');
  const time = message.createdAt === null ? 'Sending…' : formatIn(message.createdAt, timeZone, 'h:mm a');
  const canChange = mine && !message.deleted && message.createdAt !== null;
  const body = (
    <>
      {showAuthor && first && !mine ? (
        <AppText variant="caption" color={colors.primary} numberOfLines={1}>
          {name}
        </AppText>
      ) : null}
      {message.deleted ? (
        <AppText variant="bodySmall" color={colors.textSecondary} style={styles.deleted}>
          This message was deleted
        </AppText>
      ) : (
        <MessageText text={message.text} usernames={usernames} onLinkError={onLinkError} />
      )}
      <AppText variant="caption" color={colors.textSecondary} style={styles.time}>
        {message.edited && !message.deleted ? 'edited · ' : ''}
        {time}
      </AppText>
    </>
  );
  const bubble = [styles.bubble, mine ? styles.mine : styles.other, selected && styles.selected];

  return (
    <View style={[styles.row, first && styles.first, mine && styles.rowMine]}>
      {showAuthor && !mine ? <View style={styles.avatar}>{first ? <Avatar name={name} photo={author?.photo} size={32} /> : null}</View> : null}
      <View style={[styles.column, mine && styles.columnMine]}>
        {canChange ? (
          <Pressable
            onPress={() => onSelect(message)}
            onLongPress={() => onSelect(message)}
            accessibilityRole="button"
            accessibilityLabel={`You, ${time}${message.edited ? ', edited' : ''}: ${message.text}`}
            accessibilityHint="Shows edit and delete."
            style={bubble}
          >
            {body}
          </Pressable>
        ) : (
          <View style={bubble}>{body}</View>
        )}
        {receipt ? (
          <AppText variant="caption" color={colors.textSecondary} style={styles.receipt}>
            {receipt}
          </AppText>
        ) : null}
      </View>
    </View>
  );
});

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    maxWidth: '86%',
    alignSelf: 'flex-start',
  },
  first: {
    paddingTop: spacing.sm,
  },
  rowMine: {
    alignSelf: 'flex-end',
  },
  avatar: {
    width: 32,
  },
  column: {
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'flex-start',
  },
  columnMine: {
    alignItems: 'flex-end',
  },
  bubble: {
    flexShrink: 1,
    maxWidth: '100%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  other: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 4,
  },
  mine: {
    backgroundColor: colors.primaryLight,
    borderTopRightRadius: 4,
  },
  selected: {
    borderColor: colors.primary,
    boxShadow: `0 0 0 1px ${colors.primary}`,
  },
  deleted: {
    fontStyle: 'italic',
  },
  time: {
    alignSelf: 'flex-end',
    fontSize: 11,
    lineHeight: 14,
  },
  receipt: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 14,
  },
}));
