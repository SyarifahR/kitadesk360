import { Pressable, View } from 'react-native';

import { AppText } from '@/components';
import { selectedState } from '@/components/selectedState';
import type { Item } from '@/features/items/logic';
import { makeStyles, typeTone, useColors } from '@/theme';

import { dayNumber, longDayLabel, monthGridKeys, sameMonth, weekdayLetters } from '../logic';

const MAX_BARS = 3;

type Props = {
  anchor: string;
  selected: string;
  todayKey: string;
  byDay: Map<string, Item[]>;
  onSelect: (day: string) => void;
};

export function MonthGrid({ anchor, selected, todayKey, byDay, onSelect }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const keys = monthGridKeys(anchor);
  const weeks = Array.from({ length: 6 }, (_, w) => keys.slice(w * 7, w * 7 + 7)).filter((week) => week.some((k) => sameMonth(k, anchor)));

  return (
    <View style={styles.grid}>
      <View style={styles.week}>
        {weekdayLetters().map((letter, i) => (
          <AppText key={i} variant="caption" color={colors.textSecondary} style={styles.letter} aria-hidden>
            {letter}
          </AppText>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={styles.week}>
          {week.map((day) => {
            const items = byDay.get(day) ?? [];
            const inMonth = sameMonth(day, anchor);
            const isSelected = day === selected;
            const isToday = day === todayKey;
            return (
              <Pressable
                key={day}
                onPress={() => onSelect(day)}
                accessibilityRole="button"
                {...selectedState(isSelected)}
                accessibilityLabel={`${longDayLabel(day)}${isToday ? ', today' : ''}, ${items.length} ${items.length === 1 ? 'item' : 'items'}`}
                style={({ pressed }) => [styles.cell, isSelected && { backgroundColor: colors.primaryLight }, pressed && styles.pressed]}
              >
                <View style={[styles.number, isToday && { backgroundColor: colors.primary }]}>
                  <AppText
                    variant="label"
                    maxFontSizeMultiplier={1.2}
                    color={isToday ? colors.textOnPrimary : inMonth ? colors.textPrimary : colors.textSecondary}
                  >
                    {dayNumber(day)}
                  </AppText>
                </View>
                <View style={styles.bars}>
                  {items.slice(0, MAX_BARS).map((item) => (
                    <View key={item.id} style={[styles.bar, { backgroundColor: typeTone(colors, item.type).solid }]} />
                  ))}
                  {items.length > MAX_BARS ? (
                    <AppText variant="caption" color={colors.textSecondary} maxFontSizeMultiplier={1} style={styles.more}>
                      +{items.length - MAX_BARS}
                    </AppText>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  grid: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 4,
    gap: 2,
  },
  week: {
    flexDirection: 'row',
  },
  letter: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: 4,
  },
  cell: {
    flex: 1,
    minHeight: 60,
    alignItems: 'center',
    paddingTop: 4,
    gap: 3,
    borderRadius: 8,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  number: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bars: {
    width: '70%',
    alignItems: 'center',
    gap: 2,
  },
  bar: {
    width: '100%',
    height: 4,
    borderRadius: 2,
  },
  more: {
    fontSize: 9,
    lineHeight: 11,
  },
}));
