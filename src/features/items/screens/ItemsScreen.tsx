import { Card, EmptyState, GradientHeader, Screen } from '@/components';

export function ItemsScreen() {
  return (
    <Screen
      bottomInset={false}
      header={<GradientHeader title="Items" subtitle="Appointments, meetings and tasks." />}
    >
      <Card>
        <EmptyState
          icon="checklist"
          title="Items arrive in the next step"
          message="Create appointments, meetings and tasks, set priorities and track their status."
        />
      </Card>
    </Screen>
  );
}
