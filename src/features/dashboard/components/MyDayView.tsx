import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { FormMessage } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { ItemRow } from '@/features/items/components/ItemRow';
import { canSetStatus, canTickPart, type Item } from '@/features/items/logic';
import { useItemActions } from '@/features/items/useItemActions';
import type { Member } from '@/features/organisation/model';
import { layout, makeStyles } from '@/theme';

import { buildMyDay, DASHBOARD_ROWS } from '../logic';
import { openList } from '../openList';
import { ActivityCard } from './ActivityCard';
import { SectionCard } from './SectionCard';
import { StatTiles } from './StatTiles';

type Props = {
  items: Item[] | null;
  orgId: string;
  uid: string;
  byUid: Map<string, Member>;
  now: number;
  timeZone: string;
};

export function MyDayView({ items, orgId, uid, byUid, now, timeZone }: Props) {
  const styles = useStyles();
  const actions = useItemActions(byUid);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const day = buildMyDay(items ?? [], uid, now, timeZone);
  const loading = items == null;

  const toggle = async (item: Item) => {
    setBusyId(item.id);
    setMessage(null);
    try {
      await actions.toggleDone(item);
    } catch (e) {
      setMessage(friendlyError(e));
    } finally {
      setBusyId(null);
    }
  };

  const rows = (list: Item[], showDate: boolean) =>
    list.map((item) => (
      <ItemRow
        key={item.id}
        item={item}
        timeZone={timeZone}
        now={now}
        byUid={byUid}
        showDate={showDate}
        showPeople={false}
        canToggle={canSetStatus(item, uid) || canTickPart(item, uid)}
        busy={busyId === item.id}
        onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
        onToggleDone={() => void toggle(item)}
      />
    ));

  return (
    <>
      <StatTiles
        loading={loading}
        stats={[
          { key: 'today', label: 'Today', value: day.today.length, onPress: () => openList('/items', 'today') },
          { key: 'overdue', label: 'Overdue', value: day.overdue, alert: true, onPress: () => openList('/items', 'overdue') },
          { key: 'waiting', label: 'To accept', value: day.waiting, onPress: () => openList('/items', 'any') },
          { key: 'open', label: 'All open', value: day.open, onPress: () => openList('/items', 'any') },
        ]}
      />
      <FormMessage message={message} />
      <View style={styles.grid}>
        <SectionCard
          title="Today"
          action={{ label: 'Calendar', onPress: () => router.navigate('/calendar') }}
          empty={loading ? 'Loading…' : day.today.length === 0 ? 'Nothing planned for today.' : null}
        >
          {rows(day.today, false)}
        </SectionCard>
        {day.earlier.length > 0 ? (
          <SectionCard title="Overdue from earlier days" action={{ label: 'See all', onPress: () => openList('/items', 'overdue') }}>
            {rows(day.earlier.slice(0, DASHBOARD_ROWS), true)}
          </SectionCard>
        ) : null}
        <SectionCard
          title="My priorities"
          action={{ label: 'See all', onPress: () => openList('/items', 'any') }}
          empty={loading ? 'Loading…' : day.priorities.length === 0 ? 'Nothing open. Items you accept show here in your own order.' : null}
        >
          {rows(day.priorities.slice(0, DASHBOARD_ROWS), true)}
        </SectionCard>
        <ActivityCard title="My recent activity" orgId={orgId} uid={uid} mine byUid={byUid} now={now} timeZone={timeZone} />
      </View>
    </>
  );
}

const useStyles = makeStyles(() => ({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: layout.cardGap,
  },
}));
