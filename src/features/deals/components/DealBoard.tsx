import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector, usePanGesture, type PanGestureConfig } from 'react-native-gesture-handler';
import Animated, {
  measure,
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText } from '@/components';
import { boardColumnAt, edgeSpeed } from '@/lib/dragMath';
import { dragStart, holdScrollWhile } from '@/lib/dragStart';
import { formatMoney } from '@/lib/money';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { isLate, STAGES, stageLabels, toColumns, type Column, type Deal, type Stage } from '../logic';

const GAP = spacing.sm;
const MIN_COLUMN = 232;
const DRAG_START = dragStart();

type Props = {
  deals: Deal[];
  currency: string;
  today: string;
  nameOf: (uid: string) => string;
  canMove: (deal: Deal) => boolean;
  dateText: (deal: Deal) => string | null;
  onOpen: (deal: Deal) => void;
  onMove: (deal: Deal, stage: Stage) => void;
};

type BoardDrag = {
  active: SharedValue<boolean>;
  pointer: SharedValue<number>;
  left: SharedValue<number>;
  viewWidth: SharedValue<number>;
  scrollX: SharedValue<number>;
  startScroll: SharedValue<number>;
  over: SharedValue<number>;
};

export function DealBoard({ deals, currency, today, nameOf, canMove, dateText, onOpen, onMove }: Props) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const [dragging, setDragging] = useState<Stage | null>(null);
  const isDragging = useRef(false);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const active = useSharedValue(false);
  const pointer = useSharedValue(0);
  const left = useSharedValue(0);
  const viewWidth = useSharedValue(0);
  const scrollX = useSharedValue(0);
  const startScroll = useSharedValue(0);
  const over = useSharedValue(-1);
  const drag: BoardDrag = { active, pointer, left, viewWidth, scrollX, startScroll, over };

  const columnWidth = Math.max(MIN_COLUMN, Math.floor((width - GAP * (STAGES.length - 1)) / STAGES.length));
  const step = columnWidth + GAP;
  const contentWidth = step * STAGES.length - GAP;

  useEffect(() => holdScrollWhile(() => isDragging.current), []);

  const follow = useFrameCallback(() => {
    'worklet';
    if (!active.get()) return;
    const speed = edgeSpeed(pointer.get() - left.get(), viewWidth.get());
    if (speed === 0) return;
    const next = Math.max(0, Math.min(Math.max(0, contentWidth - viewWidth.get()), scrollX.get() + speed));
    if (next === scrollX.get()) return;
    scrollTo(scrollRef, next, 0, false);
    scrollX.set(next);
    over.set(boardColumnAt(pointer.get() - left.get(), next, step, STAGES.length));
  }, false);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollX.set(e.contentOffset.x);
    },
  });

  const begin = (stage: Stage) => {
    isDragging.current = true;
    setDragging(stage);
    follow.setActive(true);
  };

  const finish = (deal: Deal, target: number) => {
    isDragging.current = false;
    follow.setActive(false);
    setDragging(null);
    const stage = STAGES[target];
    if (stage && stage !== deal.stage) onMove(deal, stage);
  };

  const measureBoard = () => {
    'worklet';
    const box = measure(scrollRef);
    left.set(box?.pageX ?? 0);
    viewWidth.set(box?.width ?? 0);
  };

  return (
    <View
      onLayout={(e) => {
        if (e.nativeEvent.layout.width > 0) setWidth(e.nativeEvent.layout.width);
      }}
    >
      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
        accessibilityLabel="Deals by stage"
      >
        {toColumns(deals).map((column, index) => (
          <StageColumn key={column.stage} column={column} index={index} width={columnWidth} currency={currency} drag={drag} raised={dragging === column.stage}>
            {column.deals.map((deal) => (
              <DealCard
                key={deal.id}
                deal={deal}
                currency={currency}
                late={isLate(deal, today)}
                who={nameOf(deal.ownerUid)}
                date={dateText(deal)}
                draggable={canMove(deal)}
                step={step}
                drag={drag}
                measureBoard={measureBoard}
                onOpen={() => onOpen(deal)}
                onBegin={() => begin(deal.stage)}
                onFinish={(target) => finish(deal, target)}
              />
            ))}
          </StageColumn>
        ))}
      </Animated.ScrollView>
    </View>
  );
}

type ColumnProps = {
  column: Column;
  index: number;
  width: number;
  currency: string;
  drag: BoardDrag;
  raised: boolean;
  children: React.ReactNode;
};

function StageColumn({ column, index, width, currency, drag, raised, children }: ColumnProps) {
  const colors = useColors();
  const styles = useStyles();
  const { active, over } = drag;
  const highlight = colors.primary;
  const animated = useAnimatedStyle(() => ({
    borderColor: active.get() && over.get() === index ? highlight : 'transparent',
  }));
  const label = stageLabels[column.stage];
  const count = column.deals.length;
  return (
    <Animated.View style={[styles.column, { width, zIndex: raised ? 10 : 0 }, animated]}>
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${label}, ${count} ${count === 1 ? 'deal' : 'deals'}, ${formatMoney(column.total, currency)}`}
        style={styles.columnHead}
      >
        <MaterialIcons
          name={column.stage === 'won' ? 'emoji-events' : column.stage === 'lost' ? 'block' : 'circle'}
          size={column.stage === 'won' || column.stage === 'lost' ? 18 : 10}
          color={column.stage === 'won' ? colors.successText : column.stage === 'lost' ? colors.textSecondary : colors.primary}
          aria-hidden
        />
        <AppText variant="label" numberOfLines={1}>
          {label}
        </AppText>
        <AppText variant="caption" color={colors.textSecondary}>
          {count}
        </AppText>
        <AppText variant="caption" color={colors.textSecondary} numberOfLines={1} style={styles.total}>
          {formatMoney(column.total, currency)}
        </AppText>
      </View>
      {children}
      {count === 0 ? (
        <AppText variant="caption" color={colors.textSecondary} style={styles.none}>
          No deals
        </AppText>
      ) : null}
    </Animated.View>
  );
}

type CardProps = {
  deal: Deal;
  currency: string;
  late: boolean;
  who: string;
  date: string | null;
  draggable: boolean;
  step: number;
  drag: BoardDrag;
  measureBoard: () => void;
  onOpen: () => void;
  onBegin: () => void;
  onFinish: (target: number) => void;
};

function DealCard({ deal, currency, late, who, date, draggable, step, drag, measureBoard, onOpen, onBegin, onFinish }: CardProps) {
  const colors = useColors();
  const styles = useStyles();
  const { active, pointer, left, scrollX, startScroll, over } = drag;
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const lifted = useSharedValue(false);
  const ignorePress = useRef(false);

  const begin = () => {
    ignorePress.current = true;
    onBegin();
  };

  const finish = (target: number) => {
    onFinish(target);
    requestAnimationFrame(() => {
      dx.set(0);
      dy.set(0);
      lifted.set(false);
    });
    setTimeout(() => {
      ignorePress.current = false;
    }, 100);
  };

  const pan = usePanGesture({
    enabled: draggable,
    minDistance: DRAG_START.minDistance,
    activateAfterLongPress: DRAG_START.activateAfterLongPress,
    touchAction: 'manipulation',
    onActivate: (e) => {
      'worklet';
      measureBoard();
      startScroll.set(scrollX.get());
      pointer.set(e.absoluteX);
      over.set(boardColumnAt(e.absoluteX - left.get(), scrollX.get(), step, STAGES.length));
      dx.set(0);
      dy.set(0);
      lifted.set(true);
      active.set(true);
      scheduleOnRN(begin);
    },
    onUpdate: (e) => {
      'worklet';
      dx.set(e.translationX);
      dy.set(e.translationY);
      pointer.set(e.absoluteX);
      over.set(boardColumnAt(e.absoluteX - left.get(), scrollX.get(), step, STAGES.length));
    },
    onDeactivate: (e) => {
      'worklet';
      const target = e.canceled ? -1 : over.get();
      active.set(false);
      over.set(-1);
      scheduleOnRN(finish, target);
    },
  } as PanGestureConfig);

  const animated = useAnimatedStyle(() => {
    const up = lifted.get();
    return {
      transform: [{ translateX: up ? dx.get() + scrollX.get() - startScroll.get() : 0 }, { translateY: up ? dy.get() : 0 }],
      opacity: up ? 0.9 : 1,
      zIndex: up ? 10 : 0,
    };
  });

  return (
    <Animated.View style={animated}>
      <GestureDetector gesture={pan}>
        <View>
          <Pressable
            onPress={() => {
              if (!ignorePress.current) onOpen();
            }}
            accessibilityRole="button"
            accessibilityLabel={[deal.name, formatMoney(deal.value, currency), deal.clientName, who, date, late ? 'late' : null, stageLabels[deal.stage]].filter(Boolean).join(', ')}
            accessibilityHint={draggable ? 'Hold and drag to another stage, or open it to change the stage' : undefined}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            <AppText variant="label" numberOfLines={2}>
              {deal.name}
            </AppText>
            <AppText variant="label" color={colors.primary}>
              {formatMoney(deal.value, currency)}
            </AppText>
            <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
              {[deal.clientName, who].filter(Boolean).join(' · ')}
            </AppText>
            {date ? (
              <AppText variant="caption" color={late ? colors.errorText : colors.textSecondary} numberOfLines={1}>
                {late ? `Late · ${date}` : date}
              </AppText>
            ) : null}
          </Pressable>
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) => ({
  content: { gap: GAP, paddingBottom: spacing.sm },
  column: {
    minHeight: 220,
    padding: spacing.sm,
    gap: spacing.sm,
    borderRadius: radius.card,
    borderWidth: 2,
    backgroundColor: colors.surfaceMuted,
  },
  columnHead: {
    minHeight: layout.minTouchTarget - spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.xs,
  },
  total: { flex: 1, textAlign: 'right' },
  none: { textAlign: 'center', paddingVertical: spacing.lg },
  card: {
    minHeight: layout.minTouchTarget,
    padding: spacing.md,
    gap: 2,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: { backgroundColor: colors.primaryLight },
}));
