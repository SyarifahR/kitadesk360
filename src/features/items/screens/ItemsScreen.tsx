import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Avatar, Backdrop, Card, EmptyState, FormMessage, GradientHeader, HeaderIconButton } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { useMembers } from '@/features/organisation/useMembers';
import { useNow } from '@/lib/useNow';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { listenToClosedItems, listenToOpenItems, updateItem, upgradeLegacyItems } from '../api';
import { FilterBar, FilterSheet, type ListView, type Scope } from '../components/ItemFilters';
import { ItemRow } from '../components/ItemRow';
import { applyFilters, EMPTY_FILTERS, groupItems, type GroupBy, type ItemFilters, type ItemGroup } from '../filters';
import { canEditItem, describeChanges, isOverdue, itemFieldsOf, type Item } from '../logic';

const SINGLE_DAY_GROUPS = ['today', 'tomorrow'];

export function ItemsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const now = useNow();
  const { members, byUid } = useMembers(org?.id ?? null);
  const [scope, setScope] = useState<Scope>('mine');
  const [view, setView] = useState<ListView>('open');
  const [filters, setFilters] = useState<ItemFilters>(EMPTY_FILTERS);
  const [groupByFor, setGroupByFor] = useState<Record<Scope, GroupBy>>({ mine: 'date', team: 'person' });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const orgId = org?.id ?? null;
  const queryKey = `${orgId}:${uid}:${view}`;
  const [result, setResult] = useState<{ key: string; items: Item[] | null; error: boolean }>({
    key: '',
    items: null,
    error: false,
  });
  const items = result.key === queryKey ? result.items : null;
  const loadError = result.key === queryKey && result.error;
  const groupBy = groupByFor[scope];

  useEffect(() => {
    if (!orgId || !uid) return;
    upgradeLegacyItems(orgId, uid).catch(() => undefined);
  }, [orgId, uid]);

  useEffect(() => {
    if (!orgId || !uid) return undefined;
    const onItems = (list: Item[]) => setResult({ key: queryKey, items: list, error: false });
    const onError = () => setResult({ key: queryKey, items: null, error: true });
    return view === 'open'
      ? listenToOpenItems(orgId, uid, onItems, onError)
      : listenToClosedItems(orgId, uid, onItems, onError);
  }, [orgId, uid, view, queryKey]);

  const visible = useMemo(() => {
    if (!items || !uid || !org) return null;
    const scoped = items.filter((i) => i.id !== pendingId && (scope === 'team' || i.assigneeUids.includes(uid)));
    return applyFilters(scoped, scope === 'team' ? filters : { ...filters, people: [] }, now, org.timeZone);
  }, [items, uid, org, pendingId, scope, filters, now]);

  const groups = useMemo<ItemGroup[]>(() => {
    if (!visible || !uid || !org) return [];
    return groupItems(visible, groupBy, {
      now,
      timeZone: org.timeZone,
      closed: view === 'closed',
      myUid: uid,
      nameOf: (u) => (u === uid ? `${byUid.get(u)?.fullName ?? 'You'} (you)` : byUid.get(u)?.fullName),
      onlyPeople: scope === 'team' ? filters.people : [uid],
    });
  }, [visible, groupBy, now, org, view, uid, byUid, scope, filters.people]);

  if (!org || !uid) return null;

  const overdueCount = view === 'open' && visible ? visible.filter((i) => isOverdue(i, now)).length : 0;
  const subtitle =
    visible == null
      ? 'Appointments, meetings and tasks'
      : `${visible.length} ${view === 'open' ? 'open' : 'finished'}${overdueCount ? ` · ${overdueCount} overdue` : ''}`;

  const toggleDone = async (item: Item) => {
    setBusyId(item.id);
    setActionError(null);
    try {
      const before = itemFieldsOf(item);
      const after = { ...before, status: item.status === 'done' ? ('todo' as const) : ('done' as const) };
      const nameOf = (u: string) => (u === uid ? 'you' : (byUid.get(u)?.fullName ?? 'someone'));
      await updateItem(org.id, item, after, uid, describeChanges(before, after, nameOf, org.timeZone));
    } catch (error) {
      setActionError(friendlyError(error));
    } finally {
      setBusyId(null);
    }
  };

  const toggleGroup = (key: string) =>
    setCollapsed((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]));

  const add = () => router.push('/item/new');
  const filtered = visible != null && items != null && visible.length === 0 && items.length > 0;

  return (
    <View style={styles.root}>
      <Backdrop />
      <GradientHeader
        title="Items"
        subtitle={subtitle}
        right={<HeaderIconButton icon="add" label="New item" onPress={add} />}
      />
      <FilterBar
        scope={scope}
        view={view}
        filters={filters}
        groupBy={groupBy}
        byUid={byUid}
        onScope={setScope}
        onView={setView}
        onFilters={setFilters}
        onOpenSheet={() => setSheetOpen(true)}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.content, { paddingBottom: insets.bottom + (pendingId ? 96 : spacing.xl) }]}>
          {loadError ? <FormMessage message="Could not load items. Check your connection." /> : null}
          {actionError ? <FormMessage message={actionError} /> : null}
          {visible == null && !loadError ? (
            <ActivityIndicator color={colors.primary} size="large" style={styles.loading} accessibilityLabel="Loading items" />
          ) : null}
          {visible != null && visible.length === 0 ? (
            <Card>
              <EmptyState
                icon={filtered ? 'filter-alt-off' : view === 'open' ? 'event-available' : 'history'}
                title={filtered ? 'No items match these filters' : view === 'open' ? 'Nothing open here' : 'Nothing finished yet'}
                message={
                  filtered
                    ? 'Try removing a filter.'
                    : view === 'open'
                      ? 'Add an appointment, meeting or task to get started.'
                      : 'Items marked done or cancelled show here.'
                }
                actionLabel={filtered ? 'Clear filters' : view === 'open' ? 'New item' : undefined}
                onAction={filtered ? () => setFilters(EMPTY_FILTERS) : view === 'open' ? add : undefined}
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
                          canToggle={canEditItem(item, uid) && !item.legacy}
                          busy={busyId === item.id}
                          onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
                          onToggleDone={() => void toggleDone(item)}
                        />
                      </Fragment>
                    ))}
                  </Card>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
      <FilterSheet
        visible={sheetOpen}
        scope={scope}
        view={view}
        filters={filters}
        groupBy={groupBy}
        members={members ?? []}
        myUid={uid}
        resultCount={visible?.length ?? 0}
        onFilters={setFilters}
        onGroupBy={(g) => setGroupByFor((current) => ({ ...current, [scope]: g }))}
        onClose={() => setSheetOpen(false)}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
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
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: layout.minTouchTarget,
  },
}));
