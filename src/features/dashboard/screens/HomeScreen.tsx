import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import { FormMessage, GradientHeader, HeaderIconButton, Screen, TabPanel } from '@/components';
import { AnnouncementsCard } from '@/features/announcements/components/AnnouncementsCard';
import { AskBar } from '@/features/ask/components/AskBar';
import { VerifyEmailBanner } from '@/features/auth/components/VerifyEmailBanner';
import { firstName } from '@/features/auth/logic';
import { Segmented } from '@/features/items/components/ItemFilters';
import { NoticesCard } from '@/features/items/components/NoticesCard';
import { useItemsQuery } from '@/features/items/useItemsQuery';
import { JoinRequestsCard } from '@/features/organisation/components/JoinRequestsCard';
import { canApproveRequests, permissionLabel } from '@/features/organisation/logic';
import { useMembers } from '@/features/organisation/useMembers';
import { useNow } from '@/lib/useNow';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';
import { layout, makeStyles } from '@/theme';

import { MyDayView } from '../components/MyDayView';
import { TeamView } from '../components/TeamView';

type Tab = 'mine' | 'team';

const TABS: { value: Tab; label: string }[] = [
  { value: 'mine', label: 'My Day' },
  { value: 'team', label: 'Team' },
];

export function HomeScreen() {
  const styles = useStyles();
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const profile = useSession((s) => s.profile);
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const now = useNow();
  const [tab, setTab] = useState<Tab>('mine');
  const orgId = org?.id ?? null;
  const uid = profile?.uid ?? null;
  const { members, byUid } = useMembers(orgId);
  const { items: loaded, error } = useItemsQuery(orgId, uid, 'open', true);
  const items = useMemo(() => loaded?.filter((i) => i.id !== pendingId) ?? null, [loaded, pendingId]);

  if (!org || !member || !profile) return null;

  const shared = { items, orgId: org.id, uid: profile.uid, byUid, now, timeZone: org.timeZone };

  return (
    <Screen
      wide
      bottomInset={false}
      header={
        <GradientHeader
          wide
          title={`Hi, ${firstName(profile.fullName)}`}
          subtitle={`${org.name} · ${permissionLabel(member.permission)}`}
          right={<HeaderIconButton icon="add" label="New item" onPress={() => router.push('/item/new')} />}
        />
      }
      pinned={<Segmented stretch label="Dashboard" value={tab} options={TABS} onChange={setTab} />}
    >
      <VerifyEmailBanner />
      {canApproveRequests(member.permission) ? <JoinRequestsCard orgId={org.id} approverUid={profile.uid} hideWhenEmpty /> : null}
      <AskBar />
      <AnnouncementsCard member={member} byUid={byUid} now={now} timeZone={org.timeZone} />
      <FormMessage message={error ? 'Could not load your items. Check your connection.' : null} />
      <TabPanel active={tab === 'mine'} style={styles.panel}>
        <NoticesCard orgId={org.id} uid={profile.uid} />
        <MyDayView {...shared} />
      </TabPanel>
      <TabPanel active={tab === 'team'} style={styles.panel}>
        <TeamView {...shared} members={members} />
      </TabPanel>
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  panel: {
    gap: layout.cardGap,
  },
}));
