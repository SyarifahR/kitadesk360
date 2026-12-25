import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Avatar, Card, DraggableList, EmptyState, FormMessage, LimitNote } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import type { Member, Organisation } from '@/features/organisation/model';
import { useGrowing } from '@/lib/useGrowing';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { former } from '@/features/organisation/former';
import { awaitingUids, canRankItem, canSetStatus, canTickPart, type Item } from '../logic';
import { firstRows, type Scope, type TaskListData } from '../taskList';
import { useItemActions } from '../useItemActions';
import { ItemMenu, type MenuAction, type RankContext } from './ItemMenu';
import { ItemRow } from './ItemRow';

const SINGLE_DAY_GROUPS = ['today', 'tomorrow'];

type Props = {
  scope: Scope;
  list: TaskListData;
  org: Organisation;
  uid: string;
  byUid: Map<string, Member>;
  now: number;
  showClosed: boolean;
  filtering: boolean;
  cut: number | null;
  loadError: boolean;
  undoShown: boolean;
  onAdd: () => void;
  onClearFilters: () => void;
};

export function TaskList({ scope, list, org, uid, byUid, now, showClosed, filtering, cut, loadError, undoShown, onAdd, onClearFilters }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const actions = useItemActions(byUid);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ item: Item; rank: RankContext | null } | null>(null);
  const ranked = list.ranked;
  const rows = useGrowing(Math.max(ranked.length, list.groups.reduce((sum, g) => sum + g.items.length, 0)));
  const shownRanked = useMemo(() => (rows >= ranked.length ? ranked : ranked.slice(0, rows)), [ranked, rows]);
  const groups = useMemo(() => firstRows(list.groups, collapsed, rows), [list.groups, collapsed, rows]);
  const filtered = filtering && !list.loading && list.total === 0;

  const personName = (u: string) => (u === uid ? 'you' : (byUid.get(u)?.fullName ?? former(byUid, 'a former member')));
  const noteFor = (item: Item, groupUid?: string) => {
    const pending = item.legacy ? [] : awaitingUids(item);
    if (pending.length) return `Waiting for ${pending.map(personName).join(', ')} to accept`;
    if (item.picUid === uid || item.picUid === groupUid) return undefined;
    return `PIC: ${byUid.get(item.picUid)?.fullName ?? former(byUid, 'a former member')}`;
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
    run(item.id, () => actions.toggleDone(item)).catch(() => undefined);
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

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + (undoShown ? 96 : spacing.xl) }]}>
        <View style={styles.content}>
          {loadError ? <FormMessage message="Could not load items. Check your connection." /> : null}
          {cut ? <LimitNote limit={cut} what={showClosed ? 'finished items' : 'open items'} /> : null}
          {actionError ? <FormMessage message={actionError} /> : null}
          {list.forMe.length > 0 ? (
            <WaitingCard
              title="Waiting for you"
              hint="Open each one to read the details, then accept it or send feedback."
              icon="assignment-ind"
              items={list.forMe}
              render={(item) => (
                <ItemRow
                  item={item}
                  timeZone={org.timeZone}
                  now={now}
                  byUid={byUid}
                  showDate
                  showPeople={false}
                  canToggle={false}
                  note={`From ${item.createdBy === uid ? 'you' : (byUid.get(item.createdBy)?.fullName ?? former(byUid, 'a former member'))}`}
                  noteWarning
                  busy={busyId === item.id}
                  onPress={() => openItem(item)}
                  onToggleDone={() => undefined}
                  onMenu={() => setMenu({ item, rank: null })}
                />
              )}
            />
          ) : null}
          {list.loading && !loadError ? (
            <ActivityIndicator color={colors.primary} size="large" style={styles.loading} accessibilityLabel="Loading items" />
          ) : null}
          {!list.loading && list.total === 0 ? (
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
                onAction={filtered ? onClearFilters : !showClosed ? onAdd : undefined}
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
                  aria-expanded={!isCollapsed}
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
                    {group.shown.map((item, index) => (
                      <Fragment key={item.id}>
                        {index > 0 ? <View style={styles.divider} /> : null}
                        <ItemRow
                          item={item}
                          timeZone={org.timeZone}
                          now={now}
                          byUid={byUid}
                          showDate={scope === 'team' || showClosed || !SINGLE_DAY_GROUPS.includes(group.key)}
                          showPeople={scope === 'team' && item.assigneeUids.length > 1}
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
          {shownRanked.length > 0 ? (
            <DraggableList
              data={shownRanked}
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
        {rows >= ranked.length && list.forOthers.length > 0 ? (
          <View style={[styles.content, styles.after]}>
            <WaitingCard
              title="Sent by you, not yet accepted"
              icon="outbox"
              items={list.forOthers}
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
        team={{ ownerUid: org.ownerUid, byUid }}
        onAction={onMenuAction}
        onClose={() => setMenu(null)}
      />
    </>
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
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: layout.minTouchTarget,
  },
}));
