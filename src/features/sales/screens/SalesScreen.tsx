import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { GradientHeader, HeaderIconButton, Screen, TabPanel } from '@/components';
import { ClaimsSection } from '@/features/claims/components/ClaimsSection';
import { useWaitingClaims } from '@/features/claims/useClaims';
import { ClientsSection } from '@/features/clients/components/ClientsSection';
import { DealsSection } from '@/features/deals/components/DealsSection';
import { Segmented } from '@/features/items/components/ItemFilters';
import { KpiSection } from '@/features/kpi/components/KpiSection';
import { useSession } from '@/store/session';
import { layout, makeStyles } from '@/theme';

import { pickSection, salesSections, sectionLabels, type SalesSection } from '../logic';

const ADD: Partial<Record<SalesSection, { label: string; open: () => void }>> = {
  deals: { label: 'New deal', open: () => router.push('/deal-form') },
  claims: { label: 'New claim', open: () => router.push('/claim-form') },
  clients: { label: 'New client', open: () => router.push('/client-form') },
};

export function SalesScreen() {
  const styles = useStyles();
  const link = useLocalSearchParams<{ section?: string }>();
  const org = useSession((s) => s.org);
  const member = useSession((s) => s.member);
  const uid = useSession((s) => s.user?.uid ?? null);
  const sections = salesSections();
  const waiting = useWaitingClaims().length;
  const [linked, setLinked] = useState(link.section);
  const [section, setSection] = useState<SalesSection>(() => pickSection(link.section, sections));
  if (link.section !== linked) {
    setLinked(link.section);
    if (link.section) setSection(pickSection(link.section, sections));
  }

  if (!org || !uid || !member) return null;
  const add = ADD[section];

  return (
    <Screen
      wide={section === 'deals'}
      bottomInset={false}
      header={
        <GradientHeader
          wide={section === 'deals'}
          title={sections.length > 1 ? 'Sales' : sectionLabels[section]}
          subtitle={org.name}
          right={add ? <HeaderIconButton icon="add" label={add.label} onPress={add.open} /> : undefined}
        />
      }
      pinned={
        sections.length > 1 ? (
          <Segmented stretch label="Sales" value={section} options={sections.map((s) => ({ value: s, label: s === 'claims' && waiting > 0 ? `${sectionLabels[s]} (${waiting})` : sectionLabels[s] }))} onChange={setSection} />
        ) : undefined
      }
    >
      <TabPanel active={section === 'kpis'} style={styles.panel}>
        <KpiSection org={org} uid={uid} member={member} />
      </TabPanel>
      <TabPanel active={section === 'deals'} style={styles.panel}>
        <DealsSection org={org} uid={uid} member={member} />
      </TabPanel>
      <TabPanel active={section === 'claims'} style={styles.panel}>
        <ClaimsSection org={org} uid={uid} member={member} />
      </TabPanel>
      <TabPanel active={section === 'clients'} style={styles.panel}>
        <ClientsSection orgId={org.id} uid={uid} />
      </TabPanel>
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  panel: {
    gap: layout.cardGap,
  },
}));
