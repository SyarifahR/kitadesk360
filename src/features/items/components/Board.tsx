import { MaterialIcons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector, ScrollView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { AppText, AvatarStack } from '@/components';
import type { Member } from '@/features/organisation/model';
import { columnAfterDrag } from '@/lib/dragMath';
import { layout, makeStyles, radius, spacing, typeTone, useColors } from '@/theme';

import { canEditItem, formatWhen, isOverdue, priorityLabels, typeIcons, typeLabels, type Item, type ItemStatus } from '../logic';
import { BOARD_COLUMNS, BOARD_DONE_LIMIT, boardColumnLabels, boardColumns, type BoardColumn } from '../ranking';

const GAP = spacing.md;

type Props = {
  items: Item[];
  uid: string;
  byUid: Map<string, Member>;
  timeZone: string;
  now: number;
  showPeople: boolean;
  columnWidth: number;
  onOpen: (item: Item) => void;
  onMenu: (item: Item) => void;
  onMove: (item: Item, status: ItemStatus) => Promise<void>;
};

type Drag = {
  activeId: SharedValue<string>;
  fromCol: SharedValue<number>;
  targetCol: SharedValue<number>;
  dx: SharedValue<number>;
  dy: SharedValue<number>;
};

type Override = { source: Item[]; status: Record<string, ItemStatus> };

export function Board({ items, uid, byUid, timeZone, now, showPeople, columnWidth, onOpen, onMenu, onMove }: Props) {
  const styles = useStyles();
  const drag: Drag = {
    activeId: useSharedValue(''),
    fromCol: useSharedValue(-1),
    targetCol: useSharedValue(-1),
    dx: useSharedValue(0),
    dy: useSharedValue(0),
  };
  const [override, setOverride] = useState<Override | null>(null);
  const shown =
    override && override.source === items
      ? items.map((i) => (override.status[i.id] ? { ...i, status: override.status[i.id] } : i))
      : items;
  const columns = boardColumns(shown);

  const reset = () => {
    drag.activeId.set('');
    drag.fromCol.set(-1);
    drag.targetCol.set(-1);
    drag.dx.set(0);
    drag.dy.set(0);
  };

  const drop = (id: string, to: number) => {
    const item = shown.find((i) => i.id === id);
    const status = BOARD_COLUMNS[to];
    if (item && status && item.status !== status) {
      setOverride({ source: items, status: { ...(override?.source === items ? override.status : {}), [id]: status } });
      onMove(item, status).catch(() => setOverride(null));
    }
    requestAnimationFrame(reset);
  };

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.board}>
      {BOARD_COLUMNS.map((col, ci) => (
        <Column key={col} col={col} index={ci} width={columnWidth} drag={drag} count={columns[col].length}>
          {columns[col].map((item) => (
            <Card
              key={item.id}
              item={item}
              col={ci}
              step={columnWidth + GAP}
              uid={uid}
              byUid={byUid}
              timeZone={timeZone}
              now={now}
              showPeople={showPeople}
              drag={drag}
              onDrop={drop}
              onOpen={() => onOpen(item)}
              onMenu={() => onMenu(item)}
            />
          ))}
        </Column>
      ))}
    </ScrollView>
  );
}

type ColumnProps = {
  col: BoardColumn;
  index: number;
  width: number;
  count: number;
  drag: Drag;
  children: ReactNode;
};

function Column({ col, index, width, count, drag, children }: ColumnProps) {
  const colors = useColors();
  const styles = useStyles();
  const highlight = useAnimatedStyle(() => {
    const isTarget = drag.targetCol.get() === index && drag.fromCol.get() !== index && drag.fromCol.get() >= 0;
    return {
      zIndex: drag.fromCol.get() === index ? 10 : 0,
      borderColor: isTarget ? colors.primary : colors.border,
      backgroundColor: isTarget ? colors.primaryLight : colors.surfaceMuted,
    };
  });

  return (
    <Animated.View style={[styles.column, { width }, highlight]} accessibilityLabel={`${boardColumnLabels[col]}, ${count} items`}>
      <View style={styles.columnHead}>
        <AppText variant="label" accessibilityRole="header">
          {boardColumnLabels[col]}
        </AppText>
        <View style={styles.count}>
          <AppText variant="caption" color={colors.textSecondary}>
            {count}
          </AppText>
        </View>
      </View>
      {count === 0 ? (
        <View style={styles.empty}>
          <AppText variant="caption" color={colors.textSecondary} align="center">
            Drag items here
          </AppText>
        </View>
      ) : (
        children
      )}
      {col === 'done' && count >= BOARD_DONE_LIMIT ? (
        <AppText variant="caption" color={colors.textSecondary} align="center">
          Showing the latest {BOARD_DONE_LIMIT}. See all in the list view.
        </AppText>
      ) : null}
    </Animated.View>
  );
}

type CardProps = {
  item: Item;
  col: number;
  step: number;
  uid: string;
  byUid: Map<string, Member>;
  timeZone: string;
  now: number;
  showPeople: boolean;
  drag: Drag;
  onDrop: (id: string, to: number) => void;
  onOpen: () => void;
  onMenu: () => void;
};

function Card({ item, col, step, uid, byUid, timeZone, now, showPeople, drag, onDrop, onOpen, onMenu }: CardProps) {
  const colors = useColors();
  const styles = useStyles();
  const tone = typeTone(colors, item.type);
  const editable = canEditItem(item, uid) && !item.legacy;
  const overdue = isOverdue(item, now);
  const flagged = item.priority === 'urgent' || item.priority === 'high';
  const people = item.assigneeUids.map((u) => ({ uid: u, name: byUid.get(u)?.fullName ?? '?', photo: byUid.get(u)?.photo }));
  const id = item.id;
  const count = BOARD_COLUMNS.length;

  const pan = usePanGesture({
    enabled: editable,
    minDistance: 1,
    onActivate: () => {
      'worklet';
      drag.activeId.set(id);
      drag.fromCol.set(col);
      drag.targetCol.set(col);
      drag.dx.set(0);
      drag.dy.set(0);
    },
    onUpdate: (e) => {
      'worklet';
      drag.dx.set(e.translationX);
      drag.dy.set(e.translationY);
      drag.targetCol.set(columnAfterDrag(col, e.translationX, step, count));
    },
    onDeactivate: () => {
      'worklet';
      scheduleOnRN(onDrop, id, drag.targetCol.get() < 0 ? col : drag.targetCol.get());
    },
  });

  const moving = useAnimatedStyle(() => {
    if (drag.activeId.get() !== id) return { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }], zIndex: 0, opacity: 1 };
    return {
      transform: [{ translateX: drag.dx.get() }, { translateY: drag.dy.get() }, { scale: 1.03 }],
      zIndex: 20,
      opacity: 0.95,
    };
  });

  return (
    <Animated.View style={[styles.card, moving]}>
      <Pressable
        onPress={onOpen}
        onLongPress={onMenu}
        delayLongPress={400}
        accessibilityRole="button"
        accessibilityLabel={`${typeLabels[item.type]}: ${item.title}. ${formatWhen(item, timeZone, now)}${overdue ? '. Overdue' : ''}`}
        accessibilityHint="Long-press for more actions."
        style={styles.cardBody}
      >
        <View style={styles.cardTop}>
          <MaterialIcons name={typeIcons[item.type]} size={14} color={tone.solid} aria-hidden />
          <AppText variant="caption" color={tone.solid} style={styles.flex}>
            {typeLabels[item.type]}
          </AppText>
          {flagged ? (
            <View style={styles.flag}>
              <MaterialIcons name="flag" size={14} color={item.priority === 'urgent' ? colors.errorText : colors.warningText} aria-hidden />
              <AppText variant="caption" color={item.priority === 'urgent' ? colors.errorText : colors.warningText}>
                {priorityLabels[item.priority]}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="label" numberOfLines={3}>
          {item.title}
        </AppText>
        <AppText variant="caption" color={overdue ? colors.errorText : colors.textSecondary} numberOfLines={1}>
          {overdue ? 'Overdue · ' : ''}
          {formatWhen(item, timeZone, now)}
        </AppText>
        {showPeople ? <AvatarStack people={people} size={22} /> : null}
      </Pressable>
      <View style={styles.cardSide}>
        <Pressable
          onPress={onMenu}
          accessibilityRole="button"
          accessibilityLabel={`More actions for ${item.title}`}
          style={styles.sideButton}
        >
          <MaterialIcons name="more-vert" size={20} color={colors.textSecondary} aria-hidden />
        </Pressable>
        {editable ? (
          <GestureDetector gesture={pan}>
            <View accessible accessibilityLabel={`Drag ${item.title} to another column`} style={[styles.sideButton, styles.grab]}>
              <MaterialIcons name="open-with" size={20} color={colors.textSecondary} aria-hidden />
            </View>
          </GestureDetector>
        ) : null}
      </View>
    </Animated.View>
  );
}

const useStyles = makeStyles((colors) => ({
  board: {
    gap: GAP,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.sm,
    alignItems: 'flex-start',
  },
  column: {
    borderRadius: radius.card,
    borderWidth: 1.5,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  columnHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
    paddingHorizontal: spacing.xs,
  },
  count: {
    minWidth: 24,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  empty: {
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardBody: {
    flex: 1,
    gap: 4,
    padding: spacing.md,
    paddingRight: 0,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  flex: {
    flex: 1,
  },
  flag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  cardSide: {
    justifyContent: 'space-between',
  },
  sideButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grab: {
    cursor: 'grab',
  },
}));
