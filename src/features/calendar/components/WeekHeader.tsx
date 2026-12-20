import { Pressable, View } from 'react-native';

import { AppText } from '@/components';
import { layout, makeStyles, useColors } from '@/theme';

import { dayNumber, longDayLabel, weekdayShort } from '../logic';
import { GUTTER_WIDTH } from './TimeGrid';

type Props = {
  days: string[];
  todayKey: string;
  counts: Map<string, number>;
  onPick: (day: string) => void;
};

export function WeekHeader({ days, todayKey, counts, onPick }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <View style={styles.gutter} />
      {days.map((day) => {
        const today = day === todayKey;
        const count = counts.get(day) ?? 0;
        return (
          <Pressable
            key={day}
            onPress={() => onPick(day)}
            accessibilityRole="button"
            accessibilityLabel={`${longDayLabel(day)}${today ? ', today' : ''}, ${count} ${count === 1 ? 'item' : 'items'}. Open the day`}
            style={({ pressed }) => [styles.day, pressed && styles.pressed]}
          >
            <AppText variant="caption" color={today ? colors.primary : colors.textSecondary} maxFontSizeMultiplier={1.2} style={styles.weekday}>
              {weekdayShort(day)}
            </AppText>
            <View style={[styles.number, today && { backgroundColor: colors.primary }]}>
              <AppText variant="label" color={today ? colors.textOnPrimary : colors.textPrimary} maxFontSizeMultiplier={1.2}>
                {dayNumber(day)}
              </AppText>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 2,
  },
  gutter: {
    width: GUTTER_WIDTH,
  },
  day: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  weekday: {
    fontSize: 11,
    lineHeight: 14,
  },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
