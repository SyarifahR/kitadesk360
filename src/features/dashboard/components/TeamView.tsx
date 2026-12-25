import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Avatar, LimitNote } from '@/components';
import { ItemRow } from '@/features/items/components/ItemRow';
import { dateKey, isCut, LIST_LIMITS, type Item } from '@/features/items/logic';
import type { Member } from '@/features/organisation/model';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { buildTeamDay, DASHBOARD_ROWS, type Workload } from '../logic';
import { openList } from '../openList';
import { ActivityCard } from './ActivityCard';
import { SectionCard } from './SectionCard';
import { StatTiles } from './StatTiles';
import { WeekBars } from './WeekBars';

type Props = {
  items: Item[] | null;
  members: Member[] | null;
  orgId: string;
  uid: string;
  byUid: Map<string, Member>;
  now: number;
  timeZone: string;
};

export function TeamView({ items, members, orgId, uid, byUid, now, timeZone }: Props) {
  const styles = useStyles();
  const loading = items == null || members == null;
  const day = buildTeamDay(items ?? [], members ?? [], now, timeZone);

  return (
    <>
      <StatTiles
        loading={loading}
        stats={[
          { key: 'today', label: 'Today', value: day.today, onPress: () => openList('team', 'today') },
          { key: 'week', label: 'This week', value: day.week, onPress: () => openList('team', 'week') },
          { key: 'overdue', label: 'Overdue', value: day.overdue, alert: true, onPress: () => openList('team', 'overdue') },
          { key: 'open', label: 'All open', value: day.open, onPress: () => openList('team', 'any') },
        ]}
      />
      {isCut(items, 'team', uid, LIST_LIMITS.open) ? <LimitNote limit={LIST_LIMITS.open} what="open items" /> : null}
      <View style={styles.grid}>
        <SectionCard title="Open items, Mon to Sun" action={{ label: 'Calendar', onPress: () => router.navigate('/calendar') }} empty={loading ? 'Loading…' : null}>
          <WeekBars days={day.days} todayKey={dateKey(now, timeZone)} />
        </SectionCard>
        <SectionCard title="Workload" empty={loading ? 'Loading…' : null}>
          {day.workload.map((w) => (
            <WorkloadRow key={w.member.uid} work={w} mine={w.member.uid === uid} />
          ))}
        </SectionCard>
        <SectionCard
          title="Upcoming meetings"
          action={day.upcoming.length > DASHBOARD_ROWS ? { label: 'See all', onPress: () => openList('team', 'next7') } : undefined}
          empty={loading ? 'Loading…' : day.upcoming.length === 0 ? 'No appointments or meetings in the next 7 days.' : null}
        >
          {day.upcoming.slice(0, DASHBOARD_ROWS).map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              timeZone={timeZone}
              now={now}
              byUid={byUid}
              showDate
              showPeople
              canToggle={false}
              onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
              onToggleDone={() => undefined}
            />
          ))}
        </SectionCard>
        <ActivityCard title="Recent team activity" orgId={orgId} uid={uid} mine={false} byUid={byUid} now={now} timeZone={timeZone} />
      </View>
    </>
  );
}

function WorkloadRow({ work, mine }: { work: Workload; mine: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const { member, open, overdue, waiting, share } = work;
  const name = mine ? `${member.fullName} (you)` : member.fullName;
  const facts = [`${open} open`, overdue ? `${overdue} overdue` : null, waiting ? `${waiting} to accept` : null].filter(Boolean).join(', ');
  return (
    <Pressable
      onPress={() => openList('team', overdue ? 'overdue' : 'any')}
      accessibilityRole="button"
      accessibilityLabel={`${name}: ${facts}`}
      accessibilityHint={overdue ? 'Opens overdue items in Team tasks' : 'Opens Team tasks'}
      style={({ pressed }) => [styles.person, pressed && styles.pressed]}
    >
      <Avatar name={member.fullName} photo={member.photo} size={36} />
      <View style={styles.flex}>
        <AppText variant="label" numberOfLines={1}>
          {name}
        </AppText>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(share * 100)}%` }]} />
        </View>
        <AppText variant="caption" color={colors.textSecondary}>
          {`${open} open`}
          {overdue ? (
            <AppText variant="caption" color={colors.errorText}>
              {` · ${overdue} overdue`}
            </AppText>
          ) : null}
          {waiting ? ` · ${waiting} to accept` : ''}
        </AppText>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: layout.cardGap,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget + spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.control,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: colors.primary,
  },
}));
