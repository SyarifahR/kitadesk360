import { BrandLockup, EmptyState, GradientHeader, Screen } from '@/components';

export default function Index() {
  return (
    <Screen header={<GradientHeader title="Welcome" subtitle="Sign-in arrives in the next step." left={<BrandLockup />} />}>
      <EmptyState icon="handshake" title="Firebase is connected" message="Accounts and sign-in come next." />
    </Screen>
  );
}
