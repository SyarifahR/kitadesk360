import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, TextButton } from '@/components';
import { useNotice } from '@/store/notice';
import { usePendingDelete } from '@/store/pendingDelete';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

const TAB_BAR_HEIGHT = 64;

export function UndoDeleteBar() {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const pending = usePendingDelete((s) => s.pending);
  const error = usePendingDelete((s) => s.error);
  const undo = usePendingDelete((s) => s.undo);
  const clearError = usePendingDelete((s) => s.clearError);

  const text = useNotice((s) => s.text);
  const undoNotice = useNotice((s) => s.undo);
  const clearNotice = useNotice((s) => s.clear);

  if (!pending && !error && !text) return null;

  const message = pending ? `Deleted "${pending.item.title}"` : (error ?? text);
  const onUndo = pending
    ? undo
    : !error && undoNotice
      ? () => {
          clearNotice();
          undoNotice();
        }
      : null;

  return (
    <View
      style={[styles.wrapper, { bottom: insets.bottom + TAB_BAR_HEIGHT + spacing.sm }]}
      pointerEvents="box-none"
    >
      <View style={styles.bar} accessibilityLiveRegion="polite" role="status">
        <AppText variant="bodySmall" color={colors.textOnPrimary} style={styles.text} numberOfLines={2}>
          {message}
        </AppText>
        {onUndo ? (
          <TextButton label="Undo" icon="undo" onPress={onUndo} style={styles.button} />
        ) : (
          <TextButton label="OK" onPress={error ? clearError : clearNotice} style={styles.button} />
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrapper: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.card,
    backgroundColor: colors.textPrimary,
  },
  text: {
    flex: 1,
  },
  button: {
    alignSelf: 'center',
    borderRadius: radius.card - spacing.sm,
    backgroundColor: colors.surface,
  },
}));
