import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { listenToActivity } from '@/features/history/api';
import { ActivityRow } from '@/features/history/components/ActivityRow';
import { agoLabel, recentActivity, type Activity } from '@/features/history/logic';
import type { Member } from '@/features/organisation/model';

import { DASHBOARD_ROWS } from '../logic';
import { SectionCard } from './SectionCard';

type Props = {
  title: string;
  orgId: string;
  uid: string;
  mine: boolean;
  byUid: Map<string, Member>;
  now: number;
  timeZone: string;
};

export function ActivityCard({ title, orgId, uid, mine, byUid, now, timeZone }: Props) {
  const [list, setList] = useState<Activity[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(
    () =>
      listenToActivity(
        orgId,
        mine ? uid : null,
        (next) => {
          setList(next);
          setFailed(false);
        },
        () => setFailed(true),
      ),
    [orgId, uid, mine],
  );

  const shown = recentActivity(list ?? [], DASHBOARD_ROWS);
  const empty = failed
    ? 'Could not load activity. Check your connection.'
    : list == null
      ? 'Loading…'
      : shown.length === 0
        ? 'Changes to items show here.'
        : null;

  return (
    <SectionCard
      title={title}
      action={{ label: 'History', onPress: () => router.push({ pathname: '/history', params: { scope: mine ? 'mine' : 'team' } }) }}
      empty={empty}
    >
      {shown.map((a) => (
        <ActivityRow key={a.id} activity={a} uid={uid} actor={byUid.get(a.actorUid)} loading={byUid.size === 0} when={agoLabel(a.createdAt, now, timeZone)} />
      ))}
    </SectionCard>
  );
}
