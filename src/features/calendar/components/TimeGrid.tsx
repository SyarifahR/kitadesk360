import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent, type HostInstance } from 'react-native';

import { AppText } from '@/components';
import type { Item } from '@/features/items/logic';
import type { RankMove } from '@/features/items/ranking';
import { formatTime12 } from '@/features/organisation/logic';
import { clockTime } from '@/lib/clock';
import { holdScrollWhile } from '@/lib/dragStart';
import { makeStyles, useColors } from '@/theme';

import { DRAG_VERTICAL_SLOP, dropSpot, ranksForColumn, type DropSpot } from '../drag';
import { hourLabel, layoutDay, longDayLabel, MIN_BLOCK_MINUTES, MINUTES_IN_DAY, slotTime, type DayBlock } from '../logic';
import { GridBlock } from './GridBlock';

export const HOUR_HEIGHT = 64;
export const GUTTER_WIDTH = 44;

const HOURS = Array.from({ length: 24 }, (_, h) => h);

type Props = {
  days: string[];
  byDay: Map<string, Item[]>;
  timeZone: string;
  uid: string;
  todayKey: string;
  nowMinutes: number;
  workStart: number;
  workEnd: number;
  compact: boolean;
  nameOf: (uid: string) => string | undefined;
  onSlot: (day: string, time: string) => void;
  onOpen: (item: Item) => void;
  canMove: (item: Item) => boolean;
  canRank: (item: Item) => boolean;
  onMove: (item: Item, day: string, start: number, length: number) => void;
  onSwap: (ranks: RankMove<Item>[]) => void;
};

type Rights = { canMove: boolean; canRank: boolean };
type Ghost = { block: DayBlock; from: number; spot: DropSpot; swapping: boolean };

export function TimeGrid({
  days,
  byDay,
  timeZone,
  uid,
  todayKey,
  nowMinutes,
  workStart,
  workEnd,
  compact,
  nameOf,
  onSlot,
  onOpen,
  canMove,
  canRank,
  onMove,
  onSwap,
}: Props) {
  const colors = useColors();
  const styles = useStyles();
  const height = HOUR_HEIGHT * 24;
  const columns = useRef(new Map<string, HostInstance>());
  const dayWidth = useRef(0);
  const dragging = useRef(false);
  const engaged = useRef(false);
  const latest = useRef<Ghost | null>(null);
  const [ghost, setGhost] = useState<Ghost | null>(null);

  useEffect(() => holdScrollWhile(() => dragging.current), []);

  const drag = (block: DayBlock, from: number, rights: Rights, dx: number, dy: number) => {
    if (!dragging.current) engaged.current = false;
    dragging.current = true;
    if (Math.abs(dy) > DRAG_VERTICAL_SLOP) engaged.current = true;
    const spot = dropSpot({
      block,
      dayIndex: from,
      dayCount: days.length,
      dayWidth: dayWidth.current,
      hourHeight: HOUR_HEIGHT,
      dx,
      dy: engaged.current ? dy : 0,
      ...rights,
    });
    const before = latest.current?.spot;
    if (before && before.dayIndex === spot.dayIndex && before.start === spot.start && before.column === spot.column) return;
    const next = { block, from, spot, swapping: spot.dayIndex === from && spot.start === block.at };
    latest.current = next;
    setGhost(next);
  };

  const drop = (blocks: DayBlock[], canceled: boolean) => {
    const last = latest.current;
    dragging.current = false;
    latest.current = null;
    setGhost(null);
    if (!last || canceled) return;
    const { block, spot } = last;
    if (!last.swapping) {
      onMove(block.item, days[spot.dayIndex], spot.start, block.length);
      return;
    }
    if (spot.column === block.column) return;
    const cluster = blocks.filter((b) => b.cluster === block.cluster);
    const ranks = ranksForColumn(cluster, block.item.id, spot.column, uid);
    onSwap(ranks);
  };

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
        {ghost ? (
          <View style={[styles.dropTime, { top: (ghost.spot.start / 60) * HOUR_HEIGHT - 9, backgroundColor: colors.primary }]}>
            <AppText variant="caption" color={colors.textOnPrimary} maxFontSizeMultiplier={1} style={styles.dropTimeText}>
              {formatTime12(clockTime(ghost.spot.start))}
            </AppText>
          </View>
        ) : null}
      </View>
      {days.map((day, index) => {
        const blocks = layoutDay(byDay.get(day) ?? [], day, timeZone, uid);
        return (
          <View
            key={day}
            ref={(node) => {
              if (node) columns.current.set(day, node);
              else columns.current.delete(day);
            }}
            onLayout={
              index === 0
                ? (e) => {
                    dayWidth.current = e.nativeEvent.layout.width;
                  }
                : undefined
            }
            style={[styles.day, { height }, ghost?.from === index && styles.dayOnTop]}
          >
            <Pressable
              onPress={pressSlot(day)}
              accessibilityRole="button"
              accessibilityLabel={`Choose a time on ${longDayLabel(day)}`}
              accessibilityHint="Shows what you can do at that time"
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
            {ghost && ghost.spot.dayIndex === index ? (
              <View
                style={[
                  styles.ghost,
                  {
                    top: (ghost.spot.start / 60) * HOUR_HEIGHT + 1,
                    height: (Math.max(MIN_BLOCK_MINUTES, ghost.block.length) / 60) * HOUR_HEIGHT - 2,
                    left: `${ghost.swapping ? (ghost.spot.column / ghost.block.columns) * 100 : 0}%`,
                    width: `${ghost.swapping ? 100 / ghost.block.columns : 100}%`,
                  },
                ]}
              />
            ) : null}
            {blocks.map((block) => {
              const { item } = block;
              const rights = { canMove: canMove(item), canRank: canRank(item) && block.columns > 1 };
              return (
                <GridBlock
                  key={item.id}
                  block={block}
                  timeZone={timeZone}
                  compact={compact}
                  hourHeight={HOUR_HEIGHT}
                  who={nameOf(item.picUid)}
                  draggable={rights.canMove || rights.canRank}
                  onOpen={() => onOpen(item)}
                  onDrag={(dx, dy) => drag(block, index, rights, dx, dy)}
                  onDrop={(canceled) => drop(blocks, canceled)}
                />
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
    zIndex: 4,
    pointerEvents: 'none',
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
  dayOnTop: {
    zIndex: 3,
  },
  ghost: {
    position: 'absolute',
    borderRadius: 6,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    pointerEvents: 'none',
  },
  dropTime: {
    position: 'absolute',
    left: 0,
    zIndex: 4,
    borderRadius: 6,
    paddingHorizontal: 3,
    pointerEvents: 'none',
  },
  dropTimeText: {
    fontSize: 10,
    lineHeight: 18,
  },
}));
