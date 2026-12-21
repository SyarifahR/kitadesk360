import { format } from 'date-fns';
import { useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture, type PanGestureConfig } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '@/components';
import { statusLabels, typeLabels, zoned } from '@/features/items/logic';
import { dragStart } from '@/lib/dragStart';
import { makeStyles, typeTone, useColors } from '@/theme';

import type { DayBlock } from '../logic';

type Props = {
  block: DayBlock;
  timeZone: string;
  compact: boolean;
  hourHeight: number;
  who?: string;
  draggable: boolean;
  onOpen: () => void;
  onDrag: (dx: number, dy: number) => void;
  onDrop: (canceled: boolean) => void;
};

const DRAG_START = dragStart();

export function GridBlock({ block, timeZone, compact, hourHeight, who, draggable, onOpen, onDrag, onDrop }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const lifted = useSharedValue(0);
  const ignorePress = useRef(false);
  const { item, start, end, column, columns } = block;
  const tone = typeTone(colors, item.type);
  const closed = item.status === 'done' || item.status === 'cancelled';
  const height = ((end - start) / 60) * hourHeight - 2;
  const from = format(zoned(item.startAt, timeZone), 'h:mm a');
  const time = `${from}${item.endAt ? ` – ${format(zoned(item.endAt, timeZone), 'h:mm a')}` : ''}`;
  const lines = Math.max(1, Math.floor((height - 4) / (compact ? 12 : 16)));

  const begin = () => {
    ignorePress.current = true;
    onDrag(0, 0);
  };

  const finish = (canceled: boolean) => {
    onDrop(canceled);
    requestAnimationFrame(() => {
      dx.set(0);
      dy.set(0);
      lifted.set(0);
    });
    setTimeout(() => {
      ignorePress.current = false;
    }, 100);
  };

  const pan = usePanGesture({
    enabled: draggable,
    minDistance: DRAG_START.minDistance,
    activateAfterLongPress: DRAG_START.activateAfterLongPress,
    touchAction: 'pan-y',
    onActivate: () => {
      'worklet';
      dx.set(0);
      dy.set(0);
      lifted.set(1);
      scheduleOnRN(begin);
    },
    onUpdate: (e) => {
      'worklet';
      dx.set(e.translationX);
      dy.set(e.translationY);
      scheduleOnRN(onDrag, e.translationX, e.translationY);
    },
    onDeactivate: (e) => {
      'worklet';
      scheduleOnRN(finish, e.canceled);
    },
  } as PanGestureConfig);

  const animated = useAnimatedStyle(() => ({
    transform: [{ translateX: dx.get() }, { translateY: dy.get() }],
    opacity: lifted.get() ? 0.8 : 1,
    zIndex: lifted.get() ? 10 : 1,
  }));

  return (
    <Animated.View
      style={[
        styles.place,
        {
          top: (start / 60) * hourHeight + 1,
          height,
          left: `${(column / columns) * 100}%`,
          width: `${100 / columns}%`,
        },
        animated,
      ]}
    >
      <GestureDetector gesture={pan}>
        <View style={styles.fill}>
          <Pressable
            onPress={() => {
              if (!ignorePress.current) onOpen();
            }}
            accessibilityRole="button"
            accessibilityLabel={`${typeLabels[item.type]}: ${item.title}, ${time}${who ? `, ${who}` : ''}, ${statusLabels[item.status]}`}
            accessibilityHint={draggable ? 'Hold and drag to move it' : undefined}
            style={({ pressed }) => [
              styles.block,
              compact && styles.blockCompact,
              { backgroundColor: tone.tint, borderLeftColor: tone.solid },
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
              {!compact && lines === 1 ? `${from} · ${item.title}` : item.title}
            </AppText>
            {!compact && lines > 1 ? (
              <AppText variant="caption" color={tone.solid} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {[time, who].filter(Boolean).join(' · ')}
              </AppText>
            ) : null}
          </Pressable>
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) => ({
  place: {
    position: 'absolute',
  },
  fill: {
    flex: 1,
  },
  block: {
    flex: 1,
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 2,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.surface,
    borderLeftWidth: 3,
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
