import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View, type TextInputInstance } from 'react-native';

import { AppText, Avatar, FormMessage } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { insertMention, mentionedUids, mentionSuggestions } from '@/features/items/logic';
import type { Member } from '@/features/organisation/model';
import { enterSends } from '@/lib/enterSends';
import { inputRows } from '@/lib/inputRows';
import { layout, makeStyles, maxFontScale, radius, spacing, typography, useColors } from '@/theme';

import { MESSAGE_LIMIT, type ChatMessage } from '../logic';

type Props = {
  people: Member[];
  uid: string;
  editing: ChatMessage | null;
  onCancelEdit: () => void;
  onSend: (text: string, mentions: string[]) => Promise<void>;
};

export function Composer({ people, uid, editing, onCancelEdit, onSend }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const inputRef = useRef<TextInputInstance>(null);
  const [text, setText] = useState(editing?.text ?? '');
  const [error, setError] = useState<string | null>(null);
  const [width, setWidth] = useState(280);
  const suggestions = mentionSuggestions(text, people, uid);
  const empty = text.trim().length === 0;

  useEffect(() => {
    if (!editing) return undefined;
    const timer = setTimeout(() => inputRef.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [editing]);

  const send = () => {
    if (empty) return;
    const sent = text;
    setText('');
    setError(null);
    onSend(sent, mentionedUids(sent, people, uid)).catch((e: unknown) => {
      setText((current) => (current ? current : sent));
      setError(friendlyError(e));
    });
  };

  return (
    <View style={styles.root}>
      {suggestions.length > 0 ? (
        <View style={styles.suggestions} accessibilityLabel="People to mention">
          {suggestions.map((p) => (
            <Pressable
              key={p.uid}
              onPress={() => {
                setText((t) => insertMention(t, p.username));
                inputRef.current?.focus();
              }}
              accessibilityRole="button"
              accessibilityLabel={`Mention ${p.fullName}`}
              style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}
            >
              <Avatar name={p.fullName} photo={people.find((m) => m.uid === p.uid)?.photo} size={24} />
              <AppText variant="label" numberOfLines={1}>
                @{p.username}
              </AppText>
              <AppText variant="caption" color={colors.textSecondary} numberOfLines={1} style={styles.flex}>
                {p.fullName}
              </AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
      {editing ? (
        <View style={styles.editing}>
          <MaterialIcons name="edit" size={14} color={colors.textSecondary} aria-hidden />
          <AppText variant="caption" color={colors.textSecondary} style={styles.flex}>
            Editing your message
          </AppText>
          <Pressable onPress={onCancelEdit} accessibilityRole="button" accessibilityLabel="Cancel editing" hitSlop={14}>
            <AppText variant="caption" color={colors.primary}>
              Cancel
            </AppText>
          </Pressable>
        </View>
      ) : null}
      <FormMessage message={error} />
      <View style={styles.row}>
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={(value) => {
            setText(value);
            setError(null);
          }}
          onKeyPress={(event) => {
            if (enterSends(event)) send();
          }}
          placeholder="Message"
          placeholderTextColor={colors.textSecondary}
          multiline
          rows={inputRows(text, width)}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width - 2 * spacing.lg)}
          maxLength={MESSAGE_LIMIT}
          maxFontSizeMultiplier={maxFontScale}
          accessibilityLabel="Write a message"
          style={styles.input}
        />
        <Pressable
          onPress={send}
          disabled={empty}
          accessibilityRole="button"
          accessibilityLabel={editing ? 'Save edit' : 'Send message'}
          aria-disabled={empty}
          style={({ pressed }) => [styles.send, (pressed || empty) && styles.dim]}
        >
          <MaterialIcons name={editing ? 'check' : 'send'} size={20} color={colors.textOnPrimary} aria-hidden />
        </Pressable>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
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
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  editing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  input: {
    ...typography.body,
    flex: 1,
    minHeight: layout.minTouchTarget,
    maxHeight: 120,
    paddingHorizontal: spacing.lg,
    outlineColor: colors.focus,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderRadius: radius.sheet,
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
  dim: {
    opacity: 0.6,
  },
}));
