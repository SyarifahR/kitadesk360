import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Card, Chip, EmptyState, FormMessage, GradientHeader, HeaderIconButton, Screen } from '@/components';
import { useMembers } from '@/features/organisation/useMembers';
import { useNow } from '@/lib/useNow';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';
import { colors, spacing } from '@/theme';

import { listenToOpenItems, listenToRecentlyClosed } from '../api';
import { ItemRow } from '../components/ItemRow';
import { compareByTime, dateKey, dayLabel, isOverdue, typeLabels, ITEM_TYPES, type Item, type ItemType } from '../logic';

type Scope = 'mine' | 'team';
type View_ = 'open' | 'closed';

export type ItemSection = { key: string; title: string; items: Item[] };

export function groupOpenItems(items: Item[], timeZone: string, now: number): ItemSection[] {
  const sorted = [...items].sort(compareByTime);
  const overdue = sorted.filter((item) => isOverdue(item, now));
  const sections: ItemSection[] = overdue.length ? [{ key: 'overdue', title: 'Overdue', items: overdue }] : [];
  for (const item of sorted) {
    if (isOverdue(item, now)) continue;
    const key = dateKey(item.startAt, timeZone);
    const last = sections[sections.length - 1];
    if (last && last.key === key) last.items.push(item);
    else sections.push({ key, title: dayLabel(item.startAt, timeZone, now), items: [item] });
  }
  return sections;
}

export function ItemsScreen() {
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const now = useNow();
  const { byUid } = useMembers(org?.id ?? null);
  const [scope, setScope] = useState<Scope>('mine');
  const [view, setView] = useState<View_>('open');
  const [type, setType] = useState<ItemType | 'all'>('all');
  const orgId = org?.id ?? null;
  const queryKey = `${orgId}:${view}:${view === 'open' ? scope : 'all'}`;
  const [result, setResult] = useState<{ key: string; items: Item[] | null; error: boolean }>({
    key: '',
    items: null,
    error: false,
  });
  const items = result.key === queryKey ? result.items : null;
  const error = result.key === queryKey && result.error;

  useEffect(() => {
    if (!orgId || !uid) return undefined;
    const onItems = (list: Item[]) => setResult({ key: queryKey, items: list, error: false });
    const onError = () => setResult({ key: queryKey, items: null, error: true });
    if (view === 'open') return listenToOpenItems(orgId, scope === 'mine' ? uid : null, onItems, onError);
    return listenToRecentlyClosed(orgId, Date.now(), onItems, onError);
  }, [orgId, uid, scope, view, queryKey]);

  const visible = useMemo(() => {
    if (!items || !uid) return null;
    return items.filter(
      (item) =>
        item.id !== pendingId &&
        (type === 'all' || item.type === type) &&
        (scope === 'team' || item.assigneeUid === uid),
    );
  }, [items, pendingId, type, scope, uid]);

  if (!org || !uid) return null;

  const sections =
    visible == null
      ? []
      : view === 'open'
        ? groupOpenItems(visible, org.timeZone, now)
        : [{ key: 'closed', title: 'Last 30 days', items: [...visible].sort((a, b) => b.startAt - a.startAt) }];

  const add = () => router.push('/item/new');

  return (
    <Screen
      bottomInset={false}
      header={
        <GradientHeader
          title="Items"
          subtitle="Appointments, meetings and tasks."
          right={<HeaderIconButton icon="add" label="New item" onPress={add} />}
        />
      }
    >
      <View style={styles.filters}>
        <View style={styles.chipRow} accessibilityRole="radiogroup" accessibilityLabel="Whose items">
          <Chip label="Mine" selected={scope === 'mine'} onPress={() => setScope('mine')} />
          <Chip label="Team" selected={scope === 'team'} onPress={() => setScope('team')} />
          <View style={styles.divider} />
          <Chip label="Open" selected={view === 'open'} onPress={() => setView('open')} />
          <Chip label="Done" selected={view === 'closed'} onPress={() => setView('closed')} />
        </View>
        <View style={styles.chipRow} accessibilityLabel="Item type">
          <Chip label="All" selected={type === 'all'} onPress={() => setType('all')} />
          {ITEM_TYPES.map((t) => (
            <Chip key={t} label={`${typeLabels[t]}s`} tone={t} selected={type === t} onPress={() => setType(t)} />
          ))}
        </View>
      </View>

      {error ? <FormMessage message="Could not load items. Check your connection." /> : null}

      {visible == null && !error ? (
        <ActivityIndicator color={colors.primary} size="large" style={styles.loading} accessibilityLabel="Loading items" />
      ) : null}

      {visible != null && visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={view === 'open' ? 'event-available' : 'history'}
            title={view === 'open' ? 'Nothing open here' : 'Nothing finished yet'}
            message={
              view === 'open'
                ? 'Add an appointment, meeting or task to get started.'
                : 'Items marked done or cancelled in the last 30 days show here.'
            }
            actionLabel={view === 'open' ? 'New item' : undefined}
            onAction={view === 'open' ? add : undefined}
          />
        </Card>
      ) : null}

      {sections.map((section) => (
        <View key={section.key} style={styles.section}>
          <AppText
            variant="label"
            color={section.key === 'overdue' ? colors.errorText : colors.textSecondary}
            accessibilityRole="header"
          >
            {section.title}
          </AppText>
          {section.items.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              timeZone={org.timeZone}
              now={now}
              assigneeName={scope === 'team' ? byUid.get(item.assigneeUid)?.fullName : undefined}
              onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
            />
          ))}
        </View>
      ))}
      {pendingId ? <View style={styles.undoSpace} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: {
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: colors.border,
    marginHorizontal: spacing.xs,
  },
  loading: {
    marginTop: spacing.xl,
  },
  section: {
    gap: spacing.sm,
  },
  undoSpace: {
    height: 64,
  },
});
