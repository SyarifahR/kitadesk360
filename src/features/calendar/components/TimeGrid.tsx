import { format } from 'date-fns';
import { useRef } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent, type HostInstance } from 'react-native';

import { AppText } from '@/components';
import { statusLabels, typeLabels, zoned, type Item } from '@/features/items/logic';
import { makeStyles, typeTone, useColors } from '@/theme';

import { hourLabel, layoutDay, longDayLabel, MINUTES_IN_DAY, slotTime } from '../logic';

export const HOUR_HEIGHT = 52;
export const GUTTER_WIDTH = 44;

const HOURS = Array.from({ length: 24 }, (_, h) => h);

type Props = {
  days: string[];
  byDay: Map<string, Item[]>;
  timeZone: string;
  todayKey: string;
  nowMinutes: number;
  workStart: number;
  workEnd: number;
  compact: boolean;
  nameOf: (uid: string) => string | undefined;
  onSlot: (day: string, time: string) => void;
  onOpen: (item: Item) => void;
};

export function TimeGrid({ days, byDay, timeZone, todayKey, nowMinutes, workStart, workEnd, compact, nameOf, onSlot, onOpen }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const height = HOUR_HEIGHT * 24;
  const columns = useRef(new Map<string, HostInstance>());

  const pressSlot = (day: string) => (e: GestureResponderEvent) => {
    const toTime = (y: unknown) => slotTime(typeof y === 'number' && Number.isFinite(y) ? (y / HOUR_HEIGHT) * 60 : workStart);
    const pageY = e?.nativeEvent?.pageY;
    const column = columns.current.get(day);
    if (typeof pageY === 'number' && Number.isFinite(pageY) && column) {
      column.measureInWindow((_x, top) => onSlot(day, toTime(pageY - top)));
      return;
    }
    onSlot(day, toTime(e?.nativeEvent?.locationY));
  };

  return (
    <View style={styles.grid}>
      <View style={[styles.gutter, { height }]}>
        {HOURS.map((h) =>
          h === 0 ? null : (
            <AppText key={h} variant="caption" color={colors.textSecondary} maxFontSizeMultiplier={1} style={[styles.hour, { top: h * HOUR_HEIGHT - 7 }]}>
              {hourLabel(h)}
            </AppText>
          ),
        )}
      </View>
      {days.map((day) => {
        const blocks = layoutDay(byDay.get(day) ?? [], day, timeZone);
        return (
          <View
            key={day}
            ref={(node) => {
              if (node) columns.current.set(day, node);
              else columns.current.delete(day);
            }}
            style={[styles.day, { height }]}
          >
            <Pressable
              onPress={pressSlot(day)}
              accessibilityRole="button"
              accessibilityLabel={`Add an item on ${longDayLabel(day)}`}
              accessibilityHint="Tap a time to add an item at that time"
              style={StyleSheet.absoluteFill}
            >
              <View style={[styles.offHours, { top: 0, height: (workStart / 60) * HOUR_HEIGHT, backgroundColor: colors.surfaceMuted }]} />
              <View
                style={[
                  styles.offHours,
                  { top: (workEnd / 60) * HOUR_HEIGHT, height: ((MINUTES_IN_DAY - workEnd) / 60) * HOUR_HEIGHT, backgroundColor: colors.surfaceMuted },
                ]}
              />
              {HOURS.map((h) => (h === 0 ? null : <View key={h} style={[styles.line, { top: h * HOUR_HEIGHT, backgroundColor: colors.border }]} />))}
            </Pressable>
            {day === todayKey ? <View style={[styles.now, { top: (nowMinutes / 60) * HOUR_HEIGHT, backgroundColor: colors.error }]} /> : null}
            {blocks.map(({ item, start, end, column, columns }) => {
              const tone = typeTone(colors, item.type);
              const closed = item.status === 'done' || item.status === 'cancelled';
              const blockHeight = ((end - start) / 60) * HOUR_HEIGHT - 2;
              const time = `${format(zoned(item.startAt, timeZone), 'h:mm a')}${item.endAt ? ` – ${format(zoned(item.endAt, timeZone), 'h:mm a')}` : ''}`;
              const who = nameOf(item.picUid);
              const lines = Math.max(1, Math.floor((blockHeight - 4) / (compact ? 12 : 16)));
              return (
                <Pressable
                  key={item.id}
                  onPress={() => onOpen(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${typeLabels[item.type]}: ${item.title}, ${time}${who ? `, ${who}` : ''}, ${statusLabels[item.status]}`}
                  style={({ pressed }) => [
                    styles.block,
                    compact && styles.blockCompact,
                    {
                      top: (start / 60) * HOUR_HEIGHT + 1,
                      height: blockHeight,
                      left: `${(column / columns) * 100}%`,
                      width: `${100 / columns}%`,
                      backgroundColor: tone.tint,
                      borderLeftColor: tone.solid,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <AppText
                    variant={compact ? 'caption' : 'label'}
                    color={tone.solid}
                    numberOfLines={compact ? lines : Math.min(lines, 2)}
                    maxFontSizeMultiplier={1.2}
                    style={[compact ? styles.compactText : null, closed && styles.closed]}
                  >
                    {item.title}
                  </AppText>
                  {!compact && lines > 1 ? (
                    <AppText variant="caption" color={tone.solid} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                      {[time, who].filter(Boolean).join(' · ')}
                    </AppText>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  grid: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
  },
  gutter: {
    width: GUTTER_WIDTH,
  },
  hour: {
    position: 'absolute',
    right: 4,
    fontSize: 10,
    lineHeight: 14,
  },
  day: {
    flex: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.border,
  },
  offHours: {
    position: 'absolute',
    left: 0,
    right: 0,
    pointerEvents: 'none',
  },
  line: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    pointerEvents: 'none',
  },
  now: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    zIndex: 2,
    pointerEvents: 'none',
  },
  block: {
    position: 'absolute',
    borderLeftWidth: 3,
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 2,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.surface,
  },
  blockCompact: {
    paddingHorizontal: 2,
    borderLeftWidth: 2,
  },
  compactText: {
    fontSize: 10,
    lineHeight: 12,
  },
  closed: {
    textDecorationLine: 'line-through',
  },
  pressed: {
    opacity: 0.85,
  },
}));
