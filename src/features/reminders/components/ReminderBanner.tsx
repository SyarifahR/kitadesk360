import { MaterialIcons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components';
import { useTopStrip } from '@/components/topStrip';
import { typeIcons } from '@/features/items/logic';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { relativeLabel, type Reminder } from '../logic';

const MAX_SHOWN = 2;

type Props = {
  reminders: Reminder[];
  now: number;
  timeZone: string;
  onOpen: (reminder: Reminder) => void;
  onDismiss: (reminder: Reminder) => void;
};

export function ReminderBanner({ reminders, now, timeZone, onOpen, onDismiss }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const setHeight = useTopStrip((s) => s.setHeight);
  const shown = reminders.length > 0;

  useEffect(() => {
    if (!shown) return undefined;
    return () => setHeight(0);
  }, [shown, setHeight]);

  if (!shown) return null;
  const hidden = reminders.length - MAX_SHOWN;

  return (
    <View testID="reminder-strip" style={[styles.wrapper, { paddingTop: insets.top + spacing.sm }]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <View style={styles.card} role="alert" accessibilityLiveRegion="polite">
        {reminders.slice(0, MAX_SHOWN).map((r) => {
          const when = relativeLabel(r, now, timeZone);
          return (
            <View key={r.fireKey} style={styles.row}>
              <Pressable
                onPress={() => onOpen(r)}
                accessibilityRole="button"
                accessibilityLabel={`Reminder: ${r.title}, ${when}`}
                accessibilityHint="Opens the item"
                style={({ pressed }) => [styles.body, pressed && styles.pressed]}
              >
                <MaterialIcons name={typeIcons[r.type]} size={22} color={colors.primary} aria-hidden />
                <View style={styles.text}>
                  <AppText variant="label" numberOfLines={1}>
                    {r.title}
                  </AppText>
                  <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                    {when}
                  </AppText>
                </View>
              </Pressable>
              <Pressable
                onPress={() => onDismiss(r)}
                accessibilityRole="button"
                accessibilityLabel={`Dismiss reminder for ${r.title}`}
                style={({ pressed }) => [styles.close, pressed && styles.pressed]}
              >
                <MaterialIcons name="close" size={20} color={colors.textSecondary} aria-hidden />
              </Pressable>
            </View>
          );
        })}
        {hidden > 0 ? (
          <AppText variant="caption" color={colors.textSecondary} style={styles.more}>
            {`+${hidden} more`}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  wrapper: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.gradientStart,
  },
  card: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    paddingVertical: spacing.xs,
    borderRadius: radius.card,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    backgroundColor: colors.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget + spacing.sm,
    paddingLeft: spacing.md,
    borderRadius: radius.control,
  },
  text: {
    flex: 1,
  },
  close: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  more: {
    paddingLeft: spacing.md,
    paddingBottom: spacing.sm,
  },
}));
