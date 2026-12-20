import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Avatar, Backdrop, Card, DraggableList, EmptyState, FormMessage, GradientHeader, HeaderIconButton } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { useMembers } from '@/features/organisation/useMembers';
import { useNow } from '@/lib/useNow';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { listenToClosedItems, listenToOpenItems, upgradeItems, upgradeLegacyItems } from '../api';
import { Board } from '../components/Board';
import { FilterBar, FilterSheet, type ListView, type Scope, type ViewMode } from '../components/ItemFilters';
import { ItemMenu, type MenuAction, type RankContext } from '../components/ItemMenu';
import { ItemRow } from '../components/ItemRow';
import { applyFilters, EMPTY_FILTERS, groupItems, type GroupBy, type ItemFilters, type ItemGroup } from '../filters';
import {
  awaitingUids,
  canRankItem,
  canSetStatus,
  canTickPart,
  forMe,
  compareByTime,
  hasAccepted,
  isAwaiting,
  isOpen,
  isOverdue,
  type Item,
  type ItemStatus,
} from '../logic';
import { sortByRank } from '../ranking';
import { useItemActions } from '../useItemActions';

const MODES: Record<Scope, readonly ViewMode[]> = {
  mine: ['list', 'ranked', 'board'],
  team: ['list', 'board'],
};

const TITLES: Record<Scope, string> = { mine: 'My tasks', team: 'Team tasks' };

const SINGLE_DAY_GROUPS = ['today', 'tomorrow'];
const BOARD_GAP = spacing.md;
const MIN_COLUMN = 240;

type Query = { key: string; items: Item[] | null; error: boolean };

function useItemsQuery(orgId: string | null, uid: string | null, kind: 'open' | 'closed', enabled: boolean) {
  const key = `${orgId}:${uid}:${kind}`;
  const [result, setResult] = useState<Query>({ key: '', items: null, error: false });

  useEffect(() => {
    if (!orgId || !uid || !enabled) return undefined;
    const onItems = (list: Item[]) => setResult({ key, items: list, error: false });
    const onError = () => setResult({ key, items: null, error: true });
    return kind === 'open' ? listenToOpenItems(orgId, uid, onItems, onError) : listenToClosedItems(orgId, uid, onItems, onError);
  }, [orgId, uid, kind, enabled, key]);

  const current = enabled && result.key === key;
  return { items: current ? result.items : null, error: current && result.error };
}

export function boardColumnWidth(windowWidth: number): { width: number; fits: boolean } {
  const available = Math.min(windowWidth, layout.maxDashboardWidth) - layout.screenPadding * 2;
  const third = Math.floor((available - BOARD_GAP * 2) / 3);
  if (third >= MIN_COLUMN) return { width: third, fits: true };
  return { width: Math.min(300, Math.round(available * 0.82)), fits: false };
}

export function ItemsScreen({ scope }: { scope: Scope }) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const now = useNow();
  const { members, byUid } = useMembers(org?.id ?? null);
  const actions = useItemActions(byUid);
  const [mode, setMode] = useState<ViewMode>('list');
  const [view, setView] = useState<ListView>('open');
  const [filters, setFilters] = useState<ItemFilters>(EMPTY_FILTERS);
  const [groupBy, setGroupBy] = useState<GroupBy>(scope === 'mine' ? 'date' : 'person');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ item: Item; rank: RankContext | null } | null>(null);
  const orgId = org?.id ?? null;
  const showClosed = mode === 'list' && view === 'closed';
  const mine = scope === 'mine';
  const open = useItemsQuery(orgId, uid, 'open', !showClosed || mine);
  const closed = useItemsQuery(orgId, uid, 'closed', showClosed || mode === 'board');

  useEffect(() => {
    if (!orgId || !uid) return;
    upgradeLegacyItems(orgId, uid).catch(() => undefined);
  }, [orgId, uid]);

  useEffect(() => {
    if (!orgId || !uid) return;
    const loaded = [...(open.items ?? []), ...(closed.items ?? [])];
    if (loaded.length) upgradeItems(orgId, loaded, uid).catch(() => undefined);
  }, [orgId, uid, open.items, closed.items]);

  const items = useMemo(() => {
    if (!uid) return null;
    const own = (list: Item[]) => (mine ? list.map((i) => forMe(i, uid)) : list);
    if (showClosed) {
      if (!closed.items || (mine && !open.items)) return null;
      return [...own(closed.items), ...own(open.items ?? []).filter((i) => mine && i.status === 'done')];
    }
    if (mode !== 'board') return open.items ? own(open.items).filter((i) => isOpen(i.status)) : null;
    if (!open.items || !closed.items) return null;
    return [...own(open.items), ...own(closed.items).filter((i) => i.status === 'done')];
  }, [uid, mine, showClosed, mode, open.items, closed.items]);
  const loadError = open.error || closed.error;

  const visible = useMemo(() => {
    if (!items || !uid || !org) return null;
    const scoped = items.filter((i) => i.id !== pendingId && (scope === 'team' || hasAccepted(i, uid)));
    return applyFilters(scoped, scope === 'team' ? filters : { ...filters, people: [] }, now, org.timeZone);
  }, [items, uid, org, pendingId, scope, filters, now]);

  const groups = useMemo<ItemGroup[]>(() => {
    if (mode !== 'list' || !visible || !uid || !org) return [];
    return groupItems(visible, groupBy, {
      now,
      timeZone: org.timeZone,
      closed: view === 'closed',
      myUid: uid,
      nameOf: (u) => (u === uid ? `${byUid.get(u)?.fullName ?? 'You'} (you)` : byUid.get(u)?.fullName),
      onlyPeople: scope === 'team' ? filters.people : [uid],
    });
  }, [mode, visible, groupBy, now, org, view, uid, byUid, scope, filters.people]);

  const ranked = useMemo(
    () => (mode === 'ranked' && visible ? sortByRank(visible) : []),
    [mode, visible],
  );

  const waiting = useMemo(() => {
    if (scope !== 'mine' || showClosed || !open.items || !uid) return { forMe: [], forOthers: [] };
    const live = open.items.filter((i) => i.id !== pendingId && !i.legacy);
    return {
      forMe: live.filter((i) => isAwaiting(i, uid)).sort(compareByTime),
      forOthers: live
        .filter((i) => i.createdBy === uid && awaitingUids(i).some((u) => u !== uid))
        .sort(compareByTime),
    };
  }, [scope, showClosed, open.items, uid, pendingId]);

  if (!org || !uid) return null;

  const openVisible = visible?.filter((i) => i.status === 'todo' || i.status === 'in_progress') ?? [];
  const overdueCount = showClosed ? 0 : openVisible.filter((i) => isOverdue(i, now)).length;
  const subtitle =
    visible == null
      ? 'Appointments, meetings and tasks'
      : showClosed
        ? `${visible.length} finished`
        : [
            `${openVisible.length} open`,
            overdueCount ? `${overdueCount} overdue` : null,
            waiting.forMe.length ? `${waiting.forMe.length} waiting for you` : null,
          ]
            .filter(Boolean)
            .join(' · ');
  const personName = (u: string) => (u === uid ? 'you' : (byUid.get(u)?.fullName ?? 'a former member'));
  const noteFor = (item: Item, groupUid?: string) => {
    const pending = item.legacy ? [] : awaitingUids(item);
    if (pending.length) return `Waiting for ${pending.map(personName).join(', ')} to accept`;
    if (item.picUid === uid || item.picUid === groupUid) return undefined;
    return `PIC: ${byUid.get(item.picUid)?.fullName ?? 'a former member'}`;
  };
  const noteProps = (item: Item, groupUid?: string) => ({
    note: noteFor(item, groupUid),
    noteWarning: !item.legacy && awaitingUids(item).length > 0,
  });

  const run = async (id: string | null, work: () => Promise<void>) => {
    setBusyId(id);
    setActionError(null);
    try {
      await work();
    } catch (error) {
      setActionError(friendlyError(error));
      throw error;
    } finally {
      setBusyId(null);
    }
  };

  const toggleDone = (item: Item) =>
    run(item.id, () =>
      canSetStatus(item, uid)
        ? actions.setStatus(item, item.status === 'done' ? 'todo' : 'done')
        : actions.tickMine(item, !item.doneUids.includes(uid)),
    ).catch(() => undefined);
  const canToggle = (item: Item) => canSetStatus(item, uid) || canTickPart(item, uid);

  const openItem = (item: Item) => router.push({ pathname: '/item/[id]', params: { id: item.id } });

  const onMenuAction = (item: Item, action: MenuAction) => {
    const index = ranked.findIndex((i) => i.id === item.id);
    const moveTo = (to: number) => run(item.id, () => actions.move(ranked, index, to)).catch(() => undefined);
    switch (action.kind) {
      case 'open':
        openItem(item);
        break;
      case 'accept':
        run(item.id, () => actions.accept(item)).catch(() => undefined);
        break;
      case 'mine':
        run(item.id, () => actions.tickMine(item, action.done)).catch(() => undefined);
        break;
      case 'edit':
        router.push({ pathname: '/item/edit/[id]', params: { id: item.id } });
        break;
      case 'status':
        run(item.id, () => actions.setStatus(item, action.status)).catch(() => undefined);
        break;
      case 'top':
        void moveTo(0);
        break;
      case 'up':
        void moveTo(index - 1);
        break;
      case 'down':
        void moveTo(index + 1);
        break;
      case 'unrank':
        run(item.id, () => actions.resetRank(item)).catch(() => undefined);
        break;
      case 'delete':
        actions.remove(item);
        break;
    }
  };

  const toggleGroup = (key: string) =>
    setCollapsed((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));

  const add = () => router.push('/item/new');
  const filtered = visible != null && items != null && visible.length === 0 && items.length > 0;
  const board = boardColumnWidth(windowWidth);
  const sheetStatuses: ItemStatus[] =
    mode === 'board' ? ['todo', 'in_progress', 'done'] : showClosed ? ['done', 'cancelled'] : ['todo', 'in_progress'];

  return (
    <View style={styles.root}>
      <Backdrop />
      <GradientHeader
        title={TITLES[scope]}
        subtitle={subtitle}
        right={<HeaderIconButton icon="add" label="New item" onPress={add} />}
      />
      <FilterBar
        modes={MODES[scope]}
        mode={mode}
        view={view}
        filters={filters}
        groupBy={groupBy}
        byUid={byUid}
        onMode={setMode}
        onView={setView}
        onFilters={setFilters}
        onOpenSheet={() => setSheetOpen(true)}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + (pendingId ? 96 : spacing.xl) }]}>
        <View style={styles.content}>
          {loadError ? <FormMessage message="Could not load items. Check your connection." /> : null}
          {actionError ? <FormMessage message={actionError} /> : null}
          {waiting.forMe.length > 0 ? (
            <WaitingCard
              title="Waiting for you"
              hint="Open each one to read the details, then accept it or send feedback."
              icon="assignment-ind"
              items={waiting.forMe}
              render={(item) => (
                <ItemRow
                  item={item}
                  timeZone={org.timeZone}
                  now={now}
                  byUid={byUid}
                  showDate
                  showPeople={false}
                  canToggle={false}
                  note={`From ${item.createdBy === uid ? 'you' : (byUid.get(item.createdBy)?.fullName ?? 'a former member')}`}
                  noteWarning
                  busy={busyId === item.id}
                  onPress={() => openItem(item)}
                  onToggleDone={() => undefined}
                  onMenu={() => setMenu({ item, rank: null })}
                />
              )}
            />
          ) : null}
          {visible == null && !loadError ? (
            <ActivityIndicator color={colors.primary} size="large" style={styles.loading} accessibilityLabel="Loading items" />
          ) : null}
          {visible != null && visible.length === 0 ? (
            <Card>
              <EmptyState
                icon={filtered ? 'filter-alt-off' : !showClosed ? 'event-available' : 'history'}
                title={filtered ? 'No items match these filters' : !showClosed ? 'Nothing open here' : 'Nothing finished yet'}
                message={
                  filtered
                    ? 'Try removing a filter.'
                    : !showClosed
                      ? 'Add an appointment, meeting or task to get started.'
                      : 'Items marked done or cancelled show here.'
                }
                actionLabel={filtered ? 'Clear filters' : !showClosed ? 'New item' : undefined}
                onAction={filtered ? () => setFilters(EMPTY_FILTERS) : !showClosed ? add : undefined}
              />
            </Card>
          ) : null}
          {groups.map((group) => {
            const isCollapsed = collapsed.includes(group.key);
            const person = group.personUid ? byUid.get(group.personUid) : undefined;
            return (
              <View key={group.key} style={styles.group}>
                <Pressable
                  onPress={() => toggleGroup(group.key)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: !isCollapsed }}
                  accessibilityLabel={`${group.title}, ${group.items.length} ${group.items.length === 1 ? 'item' : 'items'}${group.overdue ? `, ${group.overdue} overdue` : ''}`}
                  style={({ pressed }) => [styles.groupHead, pressed && styles.groupPressed]}
                >
                  {group.personUid ? <Avatar name={person?.fullName ?? '?'} photo={person?.photo} size={32} /> : null}
                  <View style={styles.groupText}>
                    <AppText
                      variant="label"
                      numberOfLines={1}
                      color={group.key === 'overdue' ? colors.errorText : colors.textPrimary}
                    >
                      {group.title}
                    </AppText>
                    <AppText variant="caption" color={colors.textSecondary}>
                      {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                      {group.overdue && group.key !== 'overdue' ? (
                        <AppText variant="caption" color={colors.errorText}>
                          {` · ${group.overdue} overdue`}
                        </AppText>
                      ) : null}
                    </AppText>
                  </View>
                  <MaterialIcons
                    name={isCollapsed ? 'expand-more' : 'expand-less'}
                    size={24}
                    color={colors.textSecondary}
                    aria-hidden
                  />
                </Pressable>
                {isCollapsed ? null : (
                  <Card style={styles.groupCard}>
                    {group.items.map((item, index) => (
                      <Fragment key={item.id}>
                        {index > 0 ? <View style={styles.divider} /> : null}
                        <ItemRow
                          item={item}
                          timeZone={org.timeZone}
                          now={now}
                          byUid={byUid}
                          showDate={groupBy !== 'date' || view === 'closed' || !SINGLE_DAY_GROUPS.includes(group.key)}
                          showPeople={scope === 'team' && (groupBy !== 'person' || item.assigneeUids.length > 1)}
                          {...noteProps(item, group.personUid)}
                          canToggle={canToggle(item)}
                          busy={busyId === item.id}
                          onPress={() => openItem(item)}
                          onToggleDone={() => void toggleDone(item)}
                          onMenu={() => setMenu({ item, rank: null })}
                        />
                      </Fragment>
                    ))}
                  </Card>
                )}
              </View>
            );
          })}
          {mode === 'ranked' && ranked.length > 0 ? (
            <DraggableList
              data={ranked}
              keyOf={(item) => item.id}
              gap={spacing.sm}
              canDrag={(item) => canRankItem(item, uid)}
              dragLabel={(item) => `Reorder ${item.title}`}
              onMove={(from, to) => run(ranked[from]?.id ?? null, () => actions.move(ranked, from, to))}
              renderItem={(item, index, handle) => (
                <View style={styles.rankedCard}>
                  <ItemRow
                    item={item}
                    timeZone={org.timeZone}
                    now={now}
                    byUid={byUid}
                    showDate
                    showRanked
                    {...noteProps(item)}
                    showPeople={false}
                    canToggle={canToggle(item)}
                    busy={busyId === item.id}
                    onPress={() => openItem(item)}
                    onToggleDone={() => void toggleDone(item)}
                    onMenu={() => setMenu({ item, rank: { index, count: ranked.length } })}
                    trailing={handle}
                  />
                </View>
              )}
            />
          ) : null}
        </View>
        {mode === 'board' && visible != null && visible.length > 0 ? (
          <View style={styles.boardWrap}>
            <Board
              items={visible}
              uid={uid}
              byUid={byUid}
              timeZone={org.timeZone}
              now={now}
              showPeople={scope === 'team'}
              columnWidth={board.width}
              onOpen={openItem}
              onMenu={(item) => setMenu({ item, rank: null })}
              onMove={(item, status) => run(item.id, () => actions.setStatus(item, status))}
            />
          </View>
        ) : null}
        {waiting.forOthers.length > 0 ? (
          <View style={[styles.content, styles.after]}>
            <WaitingCard
              title="Sent by you, not yet accepted"
              icon="outbox"
              items={waiting.forOthers}
              render={(item) => (
                <ItemRow
                  item={item}
                  timeZone={org.timeZone}
                  now={now}
                  byUid={byUid}
                  showDate
                  showPeople={false}
                  canToggle={false}
                  {...noteProps(item)}
                  onPress={() => openItem(item)}
                  onToggleDone={() => undefined}
                  onMenu={() => setMenu({ item, rank: null })}
                />
              )}
            />
          </View>
        ) : null}
      </ScrollView>
      <ItemMenu
        item={menu?.item ?? null}
        uid={uid}
        rank={menu?.rank ?? null}
        onAction={onMenuAction}
        onClose={() => setMenu(null)}
      />
      <FilterSheet
        visible={sheetOpen}
        scope={scope}
        statuses={sheetStatuses}
        showGroupBy={mode === 'list'}
        filters={filters}
        groupBy={groupBy}
        members={members ?? []}
        myUid={uid}
        resultCount={visible?.length ?? 0}
        onFilters={setFilters}
        onGroupBy={setGroupBy}
        onClose={() => setSheetOpen(false)}
      />
    </View>
  );
}

type WaitingProps = {
  title: string;
  hint?: string;
  icon: 'assignment-ind' | 'outbox';
  items: Item[];
  render: (item: Item) => ReactNode;
};

function WaitingCard({ title, hint, icon, items, render }: WaitingProps) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <View style={styles.groupHead}>
        <MaterialIcons name={icon} size={24} color={colors.primary} aria-hidden />
        <View style={styles.groupText}>
          <AppText variant="label" accessibilityRole="header">
            {title} ({items.length})
          </AppText>
          {hint ? (
            <AppText variant="caption" color={colors.textSecondary}>
              {hint}
            </AppText>
          ) : null}
        </View>
      </View>
      <Card style={[styles.groupCard, styles.waitingCard]}>
        {items.map((item, index) => (
          <Fragment key={item.id}>
            {index > 0 ? <View style={styles.divider} /> : null}
            {render(item)}
          </Fragment>
        ))}
      </Card>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  after: {
    paddingTop: spacing.lg,
  },
  waitingCard: {
    borderColor: colors.primary,
  },
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    gap: spacing.lg,
  },
  loading: {
    marginTop: spacing.xl,
  },
  group: {
    gap: spacing.xs,
  },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.control,
  },
  groupPressed: {
    backgroundColor: colors.primaryLight,
  },
  groupText: {
    flex: 1,
  },
  groupCard: {
    padding: 0,
    paddingLeft: spacing.xs,
    overflow: 'hidden',
  },
  rankedCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: spacing.xs,
  },
  boardWrap: {
    width: '100%',
    maxWidth: layout.maxDashboardWidth,
    alignSelf: 'center',
    paddingTop: spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: layout.minTouchTarget,
  },
}));
