import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Backdrop, GradientHeader, HeaderIconButton, TabPanel } from '@/components';
import { useMembers } from '@/features/organisation/useMembers';
import { useNow } from '@/lib/useNow';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';
import { makeStyles } from '@/theme';

import { upgradeItems, upgradeLegacyItems } from '../api';
import { FilterBar, type ListView } from '../components/ItemFilters';
import { TaskList } from '../components/TaskList';
import { isCut, LIST_LIMITS } from '../logic';
import { activeFilterCount, EMPTY_FILTERS, WHEN_FILTERS, type ItemFilters } from '../filters';
import { buildTaskList, taskListSummary, type Scope, type TaskListData } from '../taskList';
import { useItemsQuery } from '../useItemsQuery';

const SCOPES: readonly Scope[] = ['mine', 'team'];
const openNew = () => router.push('/item/new');

export function ItemsScreen() {
  const styles = useStyles();
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const now = useNow();
  const { byUid } = useMembers(org?.id ?? null);
  const [view, setView] = useState<ListView>('open');
  const [filters, setFilters] = useState<ItemFilters>(EMPTY_FILTERS);
  const link = useLocalSearchParams<{ scope?: string; when?: string; at?: string }>();
  const [linkedScope, setLinkedScope] = useState(link.scope);
  const [scope, setScope] = useState<Scope>(link.scope === 'team' ? 'team' : 'mine');
  const [openedAt, setOpenedAt] = useState<string | undefined>(undefined);
  if (link.scope !== linkedScope || (link.at && link.at !== openedAt)) {
    setLinkedScope(link.scope);
    setOpenedAt(link.at);
    setScope(link.scope === 'team' ? 'team' : 'mine');
    setView('open');
    setFilters({ ...EMPTY_FILTERS, when: WHEN_FILTERS.find((w) => w === link.when) ?? 'any' });
  }
  const orgId = org?.id ?? null;
  const showClosed = view === 'closed';
  const open = useItemsQuery(orgId, uid, 'open', true);
  const closed = useItemsQuery(orgId, uid, 'closed', showClosed);

  useEffect(() => {
    if (!orgId || !uid) return;
    upgradeLegacyItems(orgId, uid).catch(() => undefined);
  }, [orgId, uid]);

  useEffect(() => {
    if (!orgId || !uid) return;
    const loaded = [...(open.items ?? []), ...(closed.items ?? [])];
    if (loaded.length) upgradeItems(orgId, loaded, uid).catch(() => undefined);
  }, [orgId, uid, open.items, closed.items]);

  const timeZone = org?.timeZone ?? null;
  const lists = useMemo<Record<Scope, TaskListData> | null>(() => {
    if (!uid || !timeZone) return null;
    const build = (which: Scope) =>
      buildTaskList({
        scope: which,
        showClosed,
        open: open.items,
        closed: closed.items,
        uid,
        hiddenId: pendingId,
        filters,
        now,
        timeZone,
        nameOf: (u) => byUid.get(u)?.fullName,
      });
    return { mine: build('mine'), team: build('team') };
  }, [uid, timeZone, showClosed, open.items, closed.items, pendingId, filters, now, byUid]);

  if (!org || !uid || !lists) return null;

  const kind = showClosed ? 'closed' : 'open';
  const cutOff = (which: Scope) => (isCut(showClosed ? closed.items : open.items, which, uid, LIST_LIMITS[kind]) ? LIST_LIMITS[kind] : null);

  return (
    <View style={styles.root}>
      <Backdrop />
      <GradientHeader
        title="Tasks"
        subtitle={taskListSummary(lists[scope], showClosed)}
        right={<HeaderIconButton icon="add" label="New item" onPress={openNew} />}
      />
      <FilterBar scope={scope} onScope={setScope} view={view} filters={filters} onView={setView} onFilters={setFilters} />
      {SCOPES.map((which) => (
        <TabPanel key={which} active={scope === which} style={styles.panel}>
          <TaskList
            scope={which}
            list={lists[which]}
            org={org}
            uid={uid}
            byUid={byUid}
            now={now}
            showClosed={showClosed}
            filtering={activeFilterCount(filters) > 0}
            cut={cutOff(which)}
            loadError={open.error || closed.error}
            undoShown={pendingId != null}
            onAdd={openNew}
            onClearFilters={() => setFilters(EMPTY_FILTERS)}
          />
        </TabPanel>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  panel: {
    flex: 1,
  },
}));
