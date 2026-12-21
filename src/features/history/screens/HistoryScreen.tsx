import { format } from 'date-fns';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import {
  AppText,
  Card,
  DropdownPill,
  EmptyState,
  FormMessage,
  GradientHeader,
  HeaderIconButton,
  Screen,
  SecondaryButton,
} from '@/components';
import { Segmented, TYPE_OPTIONS } from '@/features/items/components/ItemFilters';
import { zoned } from '@/features/items/logic';
import { useMembers } from '@/features/organisation/useMembers';
import { goBack } from '@/lib/navigation';
import { useNow } from '@/lib/useNow';
import { useSession } from '@/store/session';
import { makeStyles, spacing, useColors } from '@/theme';

import { ActivityRow } from '../components/ActivityRow';
import { EMPTY_HISTORY_FILTERS, groupByDay, HISTORY_WHEN, historyWhenLabels, type HistoryFilters, type HistoryScope } from '../logic';
import { useHistory } from '../useHistory';

const SCOPES: { value: HistoryScope; label: string }[] = [
  { value: 'team', label: 'Whole team' },
  { value: 'mine', label: 'Mine' },
];
const WHEN_OPTIONS = HISTORY_WHEN.map((w) => ({ value: w, label: historyWhenLabels[w] }));

export function HistoryScreen() {
  const colors = useColors();
  const styles = useStyles();
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);
  const params = useLocalSearchParams<{ scope?: string }>();
  const now = useNow();
  const { members, byUid } = useMembers(org?.id ?? null);
  const [scope, setScope] = useState<HistoryScope>(params.scope === 'mine' ? 'mine' : 'team');
  const [filters, setFilters] = useState<HistoryFilters>(EMPTY_HISTORY_FILTERS);
  const timeZone = org?.timeZone ?? 'Asia/Kuala_Lumpur';
  const seesAll = member?.permission === 'owner' || member?.permission === 'manager';
  const history = useHistory({ orgId: org?.id ?? null, uid, scope, seesAll, filters, timeZone });

  const people = useMemo(() => {
    const others = (members ?? []).filter((m) => m.uid !== uid).sort((a, b) => a.fullName.localeCompare(b.fullName));
    return [
      { value: 'all', label: 'Everyone' },
      ...(uid ? [{ value: uid, label: 'Me' }] : []),
      ...others.map((m) => ({ value: m.uid, label: m.fullName })),
    ];
  }, [members, uid]);

  if (!org || !member || !uid) return null;

  const { entries, error, hasMore, loadingMore, loadMore, refresh } = history;
  const filtered = filters.person !== 'all' || filters.type !== 'all' || filters.when !== 'any';

  return (
    <Screen
      header={
        <GradientHeader
          title="Change history"
          subtitle={org.name}
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack('/more')} />}
          right={<HeaderIconButton icon="refresh" label="Refresh" onPress={refresh} />}
        />
      }
      pinned={
        <>
          <Segmented stretch label="Whose history" value={scope} options={SCOPES} onChange={setScope} />
          <View style={styles.filters}>
            <DropdownPill
              label="By"
              icon="person-outline"
              value={filters.person}
              options={people}
              active={filters.person !== 'all'}
              onChange={(person) => setFilters({ ...filters, person })}
            />
            <DropdownPill
              label="Type"
              icon="filter-list"
              value={filters.type}
              options={TYPE_OPTIONS}
              active={filters.type !== 'all'}
              onChange={(type) => setFilters({ ...filters, type })}
            />
            <DropdownPill
              label="When"
              icon="event"
              value={filters.when}
              options={WHEN_OPTIONS}
              active={filters.when !== 'any'}
              onChange={(when) => setFilters({ ...filters, when })}
            />
          </View>
        </>
      }
    >
      <FormMessage message={error ? 'Could not load the history. Check your connection, then refresh.' : null} />
      {entries == null && !error ? <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading history" /> : null}
      {entries?.length === 0 && !hasMore ? (
        <Card>
          <EmptyState
            icon={filtered ? 'filter-alt-off' : 'history'}
            title={filtered ? 'No changes match these filters' : 'No changes yet'}
            message={filtered ? 'Try removing a filter.' : 'Adding, editing or finishing an item shows here.'}
            actionLabel={filtered ? 'Clear filters' : undefined}
            onAction={filtered ? () => setFilters(EMPTY_HISTORY_FILTERS) : undefined}
          />
        </Card>
      ) : null}
      {groupByDay(entries ?? [], now, timeZone).map((day) => (
        <Card key={day.key} style={styles.day}>
          <AppText variant="label" accessibilityRole="header">
            {day.title}
          </AppText>
          {day.entries.map((a) => (
            <ActivityRow
              key={a.id}
              full
              activity={a}
              uid={uid}
              actor={byUid.get(a.actorUid)}
              when={a.createdAt == null ? 'Just now' : format(zoned(a.createdAt, timeZone), 'h:mm a')}
            />
          ))}
        </Card>
      ))}
      {hasMore ? <SecondaryButton label="Show older changes" onPress={() => void loadMore()} loading={loadingMore} /> : null}
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.xs,
    rowGap: spacing.sm,
  },
  day: {
    gap: spacing.sm,
  },
}));
