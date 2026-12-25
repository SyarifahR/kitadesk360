import { MaterialIcons } from '@expo/vector-icons';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { AppText, Card, DropdownPill, FormMessage, GradientHeader, HeaderIconButton, LimitNote, Screen, TextButton } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { listenToClosedItems, listenToOpenItems } from '@/features/items/api';
import { ItemRow } from '@/features/items/components/ItemRow';
import { Segmented } from '@/features/items/components/ItemFilters';
import { canEditItem, canRankItem, dateKey, isCut, LIST_LIMITS, rescheduledFields, scheduleOf, toInstant, type Item } from '@/features/items/logic';
import type { RankMove } from '@/features/items/ranking';
import { useItemActions } from '@/features/items/useItemActions';
import { formatTime12 } from '@/features/organisation/logic';
import { useMembers } from '@/features/organisation/useMembers';
import { useNow } from '@/lib/useNow';
import { minuteOfDayIn } from '@/lib/zone';
import { useNotice } from '@/store/notice';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';
import { layout, makeStyles, spacing, useColors } from '@/theme';

import { DayPopup, type DayTarget } from '../components/DayPopup';
import { MonthGrid } from '../components/MonthGrid';
import { HOUR_HEIGHT, TimeGrid } from '../components/TimeGrid';
import { WeekHeader } from '../components/WeekHeader';
import { scheduleAt } from '../drag';
import {
  addDaysToKey,
  CALENDAR_VIEWS,
  calendarViewLabels,
  itemsByDay,
  longDayLabel,
  monthGridKeys,
  matchesPerson,
  minutesOf,
  rangeTitle,
  shiftAnchor,
  weekKeys,
  type CalendarView,
  type PersonFilter,
} from '../logic';

type Loaded = { key: string; open: Item[] | null; closed: Item[] | null; closedMonth: string | null; error: boolean };

function useCalendarItems(orgId: string | null, uid: string | null, withClosed: boolean, month: string, timeZone: string) {
  const key = `${orgId}:${uid}`;
  const [state, setState] = useState<Loaded>({ key: '', open: null, closed: null, closedMonth: null, error: false });

  useEffect(() => {
    if (!orgId || !uid) return undefined;
    const onError = () => setState((s) => ({ ...s, key, error: true }));
    return listenToOpenItems(orgId, uid, (open) => setState((s) => ({ ...(s.key === key ? s : { closed: null, closedMonth: null }), key, open, error: false })), onError);
  }, [orgId, uid, key]);

  useEffect(() => {
    if (!orgId || !uid || !withClosed) return undefined;
    const onError = () => setState((s) => ({ ...s, key, error: true }));
    const days = monthGridKeys(`${month}-01`);
    const start = toInstant(days[0], '00:00', timeZone);
    const end = toInstant(addDaysToKey(days[days.length - 1], 1), '00:00', timeZone);
    if (start == null || end == null) return undefined;
    return listenToClosedItems(orgId, uid, (closed) => setState((s) => ({ ...(s.key === key ? s : { open: null }), key, closed, closedMonth: month, error: false })), onError, { start, end });
  }, [orgId, uid, key, withClosed, month, timeZone]);

  const current = state.key === key;
  const items = useMemo(() => (current && state.open ? [...state.open, ...(state.closed ?? [])] : null), [current, state.open, state.closed]);
  const cut = current && uid != null && (isCut(state.open, 'team', uid, LIST_LIMITS.open) || isCut(state.open, 'mine', uid, LIST_LIMITS.open));
  return { items, cut, ready: items != null && state.closedMonth === month, error: current && state.error } as const;
}

export function CalendarScreen() {
  const colors = useColors();
  const styles = useStyles();
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const focused = useIsFocused();
  const now = useNow();
  const { members, byUid } = useMembers(org?.id ?? null);
  const timeZone = org?.timeZone ?? 'Asia/Kuala_Lumpur';
  const todayKey = dateKey(now, timeZone);
  const [view, setView] = useState<CalendarView>('week');
  const [anchor, setAnchor] = useState(todayKey);
  const [lastToday, setLastToday] = useState(todayKey);
  if (todayKey !== lastToday) {
    setLastToday(todayKey);
    if (anchor === lastToday) setAnchor(todayKey);
  }
  const [person, setPerson] = useState<PersonFilter>('all');
  const [target, setTarget] = useState<DayTarget | null>(null);
  const actions = useItemActions(byUid);
  const showNotice = useNotice((s) => s.show);
  const [moved, setMoved] = useState<{ source: Item[]; changed: Item[] } | null>(null);
  const { items, cut, ready, error } = useCalendarItems(org?.id ?? null, uid, focused, anchor.slice(0, 7), timeZone);

  const byDay = useMemo(() => {
    if (!items || !uid) return new Map<string, Item[]>();
    return itemsByDay(
      items
        .map((i) => (moved?.source === items ? (moved.changed.find((c) => c.id === i.id) ?? i) : i))
        .filter((i) => i.id !== pendingId && matchesPerson(i, person, uid)),
      timeZone,
    );
  }, [items, moved, uid, pendingId, person, timeZone]);

  const counts = useMemo(() => new Map([...byDay].map(([k, list]) => [k, list.length])), [byDay]);

  const personOptions = useMemo(() => {
    const others = (members ?? []).filter((m) => m.uid !== uid).sort((a, b) => a.fullName.localeCompare(b.fullName));
    return [
      { value: 'all' as PersonFilter, label: 'Everyone' },
      { value: 'mine' as PersonFilter, label: 'Only mine' },
      ...others.map((m) => ({ value: `member:${m.uid}` as PersonFilter, label: m.fullName })),
    ];
  }, [members, uid]);

  if (!org || !uid) return null;

  const workStart = minutesOf(org.workingHours.start);
  const workEnd = Math.max(workStart, minutesOf(org.workingHours.end));
  const nowMinutes = minuteOfDayIn(now, timeZone);
  const nameOf = (u: string) => byUid.get(u)?.fullName;
  const days = view === 'week' ? weekKeys(anchor) : [anchor];
  const showingToday = view === 'week' ? days.includes(todayKey) : anchor === todayKey;

  const addAt = (date: string, time?: string) =>
    router.push({ pathname: '/item/new', params: time ? { date, time } : { date } });
  const openItem = (item: Item) => router.push({ pathname: '/item/[id]', params: { id: item.id } });
  const openMenu = (item: Item) => setTarget({ day: dateKey(item.startAt, timeZone), itemId: item.id });
  const saveMove = async (changed: Item[], save: () => Promise<void>, done: () => void) => {
    if (items) setMoved({ source: items, changed });
    try {
      await save();
      done();
    } catch (e) {
      setMoved(null);
      showNotice(friendlyError(e));
    }
  };

  const moveItem = (item: Item, day: string, start: number, length: number) => {
    const schedule = scheduleAt(item, length, day, start);
    const next = { ...item, ...rescheduledFields(item, schedule, timeZone) };
    const undo = () => saveMove([item], () => actions.reschedule(next, scheduleOf(item, timeZone)), () => undefined);
    void saveMove([next], () => actions.reschedule(item, schedule), () =>
      showNotice(`Moved to ${longDayLabel(day)}, ${formatTime12(schedule.startTime)}`, () => void undo()),
    );
  };

  const swapItems = (ranks: RankMove<Item>[]) => {
    if (ranks.length === 0) {
      showNotice('These have the same time and priority, so it stays in its place.');
      return;
    }
    const before = ranks.map(({ item }) => item);
    const after = ranks.map(({ item, value }) => ({ ...item, rankBy: { ...item.rankBy, [uid]: value } }));
    const undo = () => saveMove(before, () => actions.setRanks(before.map((item) => ({ item, value: item.rankBy[uid] ?? null }))), () => undefined);
    void saveMove(after, () => actions.setRanks(ranks), () =>
      showNotice('Order changed here and in My tasks', () => void undo()),
    );
  };

  const move = (direction: 1 | -1) => setAnchor((a) => shiftAnchor(view, a, direction));
  const pickDay = (day: string) => {
    setAnchor(day);
    setView('day');
  };

  const header = (
    <GradientHeader
      title="Calendar"
      subtitle={org.name}
      right={<HeaderIconButton icon="add" label="Add an item" onPress={() => addAt(anchor)} />}
    />
  );

  const pinned = (
    <>
      <View style={styles.toolbar}>
        <View style={styles.flex}>
          <Segmented
            small
            label="Calendar view"
            value={view}
            options={CALENDAR_VIEWS.map((v) => ({ value: v, label: calendarViewLabels[v] }))}
            onChange={setView}
          />
        </View>
        <DropdownPill label="Show" icon="person-outline" value={person} options={personOptions} active={person !== 'all'} onChange={setPerson} />
      </View>
      <View style={styles.toolbar}>
        <Pressable
          onPress={() => move(-1)}
          accessibilityRole="button"
          accessibilityLabel={`Previous ${view}`}
          style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
        >
          <MaterialIcons name="chevron-left" size={26} color={colors.textPrimary} aria-hidden />
        </Pressable>
        <AppText variant="label" accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {rangeTitle(view, anchor)}
        </AppText>
        {ready || error ? null : <ActivityIndicator size="small" color={colors.primary} style={styles.loading} accessibilityLabel="Loading the calendar" />}
        <Pressable
          onPress={() => move(1)}
          accessibilityRole="button"
          accessibilityLabel={`Next ${view}`}
          style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
        >
          <MaterialIcons name="chevron-right" size={26} color={colors.textPrimary} aria-hidden />
        </Pressable>
        <TextButton label="Today" onPress={() => setAnchor(todayKey)} disabled={showingToday} />
      </View>
      {view === 'week' ? <WeekHeader days={days} todayKey={todayKey} counts={counts} onPick={(day) => setTarget({ day })} /> : null}
    </>
  );

  const selectedItems = byDay.get(anchor) ?? [];
  const scrollToY = view === 'month' ? 0 : spacing.lg + Math.max(0, (workStart / 60 - 0.5) * HOUR_HEIGHT);

  return (
    <Screen bottomInset={false} header={header} pinned={pinned} scrollToY={scrollToY} scrollKey={view}>
      <FormMessage message={error ? 'Could not load the calendar. Check your connection.' : null} />
      {cut ? <LimitNote limit={LIST_LIMITS.open} what="open items" /> : null}
      {view === 'month' ? (
        <>
          <MonthGrid
            anchor={anchor}
            selected={anchor}
            todayKey={todayKey}
            byDay={byDay}
            onSelect={(day) => {
              setAnchor(day);
              setTarget({ day });
            }}
          />
          <Card style={styles.agenda}>
            <View style={styles.agendaHead}>
              <AppText variant="h3" accessibilityRole="header" style={styles.flex}>
                {anchor === todayKey ? `Today, ${longDayLabel(anchor)}` : longDayLabel(anchor)}
              </AppText>
              <TextButton label="Add" icon="add" onPress={() => addAt(anchor)} />
            </View>
            {selectedItems.length === 0 ? (
              <AppText variant="bodySmall" color={colors.textSecondary}>
                {ready || error ? 'Nothing on this day.' : 'Loading…'}
              </AppText>
            ) : (
              selectedItems.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  timeZone={timeZone}
                  now={now}
                  byUid={byUid}
                  showDate={false}
                  showPeople
                  canToggle={false}
                  onPress={() => openItem(item)}
                  onToggleDone={() => undefined}
                  onMenu={() => openMenu(item)}
                />
              ))
            )}
          </Card>
        </>
      ) : (
        <TimeGrid
          days={days}
          byDay={byDay}
          timeZone={timeZone}
          uid={uid}
          todayKey={todayKey}
          nowMinutes={nowMinutes}
          workStart={workStart}
          workEnd={workEnd}
          compact={view === 'week'}
          nameOf={nameOf}
          onSlot={(day, time) => setTarget({ day, time })}
          onOpen={openMenu}
          canMove={(item) => canEditItem(item, uid) && !item.legacy}
          canRank={(item) => canRankItem(item, uid)}
          onMove={moveItem}
          onSwap={swapItems}
        />
      )}
      <DayPopup
        key={timeZone}
        target={target}
        items={target ? (byDay.get(target.day) ?? []) : []}
        findItem={(id) => [...byDay.values()].flat().find((i) => i.id === id)}
        uid={uid}
        team={{ ownerUid: org.ownerUid, byUid }}
        timeZone={timeZone}
        todayKey={todayKey}
        now={now}
        onClose={() => setTarget(null)}
        onAdd={addAt}
        onOpenDay={view === 'day' ? undefined : pickDay}
        onOpen={openItem}
        onEdit={(item) => router.push({ pathname: '/item/edit/[id]', params: { id: item.id } })}
        onDelete={actions.remove}
        onReschedule={async (item, schedule) => {
          await actions.reschedule(item, schedule);
          setAnchor(schedule.date);
        }}
      />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  arrow: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: layout.minTouchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  title: {
    flex: 1,
    textAlign: 'center',
  },
  loading: {
    position: 'absolute',
    left: 52,
  },
  agenda: {
    gap: spacing.sm,
  },
  agendaHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
}));
