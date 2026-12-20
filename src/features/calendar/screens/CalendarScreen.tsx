import { Card, EmptyState, GradientHeader, Screen } from '@/components';

export function CalendarScreen() {
  return (
    <Screen bottomInset={false} header={<GradientHeader title="Calendar" subtitle="Day, week and month views." />}>
      <Card>
        <EmptyState
          icon="calendar-month"
          title="The calendar is coming"
          message="You will see the team's appointments, meetings and tasks here after the next build steps."
        />
      </Card>
    </Screen>
  );
}
