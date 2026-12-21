import { View } from 'react-native';

import { AppText } from '@/components';
import { dayNumber, longDayLabel, weekdayShort } from '@/features/calendar/logic';
import { makeStyles, spacing, useColors } from '@/theme';

const BAR_AREA = 72;

type Props = { days: { key: string; count: number }[]; todayKey: string };

export function WeekBars({ days, todayKey }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const most = Math.max(1, ...days.map((d) => d.count));
  return (
    <View style={styles.row}>
      {days.map((d) => {
        const today = d.key === todayKey;
        return (
          <View
            key={d.key}
            accessible
            accessibilityLabel={`${longDayLabel(d.key)}${today ? ', today' : ''}: ${d.count} open`}
            style={styles.day}
          >
            <View style={styles.area}>
              <AppText variant="caption" color={d.count ? colors.textPrimary : colors.textSecondary} maxFontSizeMultiplier={1.2}>
                {d.count}
              </AppText>
              <View style={[styles.bar, { height: d.count ? Math.max(6, (d.count / most) * BAR_AREA) : 0 }]} />
            </View>
            <AppText variant="caption" color={today ? colors.primary : colors.textSecondary} maxFontSizeMultiplier={1.2} style={today && styles.today}>
              {today ? 'Today' : weekdayShort(d.key)}
            </AppText>
            <AppText variant="caption" color={colors.textSecondary} maxFontSizeMultiplier={1.2}>
              {dayNumber(d.key)}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
  },
  day: {
    flex: 1,
    alignItems: 'center',
  },
  area: {
    height: BAR_AREA + 20,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'flex-end',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: spacing.xs,
  },
  bar: {
    width: 20,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: colors.primary,
  },
  today: {
    fontWeight: '700',
  },
}));
