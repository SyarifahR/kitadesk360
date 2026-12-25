import { MaterialIcons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { indexAfterDrag } from '@/lib/dragMath';
import { layout, makeStyles, useColors } from '@/theme';

type Props<T> = {
  data: T[];
  keyOf: (item: T) => string;
  gap: number;
  canDrag: (item: T) => boolean;
  dragLabel: (item: T) => string;
  onMove: (from: number, to: number) => Promise<void> | void;
  renderItem: (item: T, index: number, handle: ReactNode) => ReactNode;
};

type Override = { source: unknown; keys: string[] };

export function DraggableList<T>({ data, keyOf, gap, canDrag, dragLabel, onMove, renderItem }: Props<T>) {
  const heights = useSharedValue<number[]>([]);
  const active = useSharedValue(-1);
  const target = useSharedValue(-1);
  const drag = useSharedValue(0);
  const [override, setOverride] = useState<Override | null>(null);

  const ordered =
    override && override.source === data
      ? [
          ...override.keys.map((k) => data.find((d) => keyOf(d) === k)).filter((d): d is T => d !== undefined),
          ...data.filter((d) => !override.keys.includes(keyOf(d))),
        ]
      : data;

  const reset = () => {
    active.set(-1);
    target.set(-1);
    drag.set(0);
  };

  const drop = (from: number, to: number) => {
    if (from !== to && from >= 0 && from < ordered.length) {
      const keys = ordered.map(keyOf);
      const [moved] = keys.splice(from, 1);
      keys.splice(Math.max(0, Math.min(keys.length, to)), 0, moved);
      setOverride({ source: data, keys });
      Promise.resolve(onMove(from, to)).catch(() => setOverride(null));
    }
    requestAnimationFrame(reset);
  };

  const setHeight = (index: number, height: number) => {
    if (height <= 0) return;
    const next = [...heights.get()];
    next[index] = height;
    next.length = ordered.length;
    heights.set(next);
  };

  return (
    <View style={{ gap }}>
      {ordered.map((item, index) => (
        <DragRow
          key={keyOf(item)}
          index={index}
          count={ordered.length}
          gap={gap}
          enabled={canDrag(item)}
          label={dragLabel(item)}
          heights={heights}
          active={active}
          target={target}
          drag={drag}
          onDrop={drop}
          onLayout={(e) => setHeight(index, e.nativeEvent.layout.height)}
          render={(handle) => renderItem(item, index, handle)}
        />
      ))}
    </View>
  );
}

type RowProps = {
  index: number;
  count: number;
  gap: number;
  enabled: boolean;
  label: string;
  heights: SharedValue<number[]>;
  active: SharedValue<number>;
  target: SharedValue<number>;
  drag: SharedValue<number>;
  onDrop: (from: number, to: number) => void;
  onLayout: (e: LayoutChangeEvent) => void;
  render: (handle: ReactNode) => ReactNode;
};

function DragRow({ index, count, gap, enabled, label, heights, active, target, drag, onDrop, onLayout, render }: RowProps) {
  const colors = useColors();
  const styles = useStyles();

  const pan = usePanGesture({
    enabled,
    minDistance: 1,
    onActivate: () => {
      'worklet';
      active.set(index);
      target.set(index);
      drag.set(0);
    },
    onUpdate: (e) => {
      'worklet';
      drag.set(e.translationY);
      target.set(indexAfterDrag(index, e.translationY, heights.get(), gap));
    },
    onDeactivate: () => {
      'worklet';
      scheduleOnRN(onDrop, index, target.get() < 0 ? index : target.get());
    },
  });

  const animated = useAnimatedStyle(() => {
    const a = active.get();
    if (a < 0) return { transform: [{ translateY: 0 }, { scale: 1 }], zIndex: 0 };
    if (a === index) return { transform: [{ translateY: drag.get() }, { scale: 1.02 }], zIndex: 10 };
    const t = target.get();
    const size = (heights.get()[a] ?? 0) + gap;
    let shift = 0;
    if (a < index && index <= t) shift = -size;
    else if (t <= index && index < a) shift = size;
    return { transform: [{ translateY: withTiming(shift, { duration: 150 }) }, { scale: 1 }], zIndex: 0 };
  });

  const handle = enabled ? (
    <GestureDetector gesture={pan}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityHint="Drag up or down to change the order."
        accessibilityActions={[
          ...(index > 0 ? [{ name: 'increment', label: 'Move up' }] : []),
          ...(index < count - 1 ? [{ name: 'decrement', label: 'Move down' }] : []),
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment') onDrop(index, index - 1);
          if (e.nativeEvent.actionName === 'decrement') onDrop(index, index + 1);
        }}
        style={styles.handle}
      >
        <MaterialIcons name="drag-indicator" size={24} color={colors.textSecondary} aria-hidden />
      </View>
    </GestureDetector>
  ) : null;

  return (
    <Animated.View onLayout={onLayout} style={animated}>
      {render(handle)}
    </Animated.View>
  );
}

const useStyles = makeStyles(() => ({
  handle: {
    width: layout.minTouchTarget,
    minHeight: layout.minTouchTarget,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'grab',
  },
}));
