export type Release = 'v1.0' | 'v1.1' | 'v1.2' | 'v1.3';

export const releaseEnabled: Record<Release, boolean> = {
  'v1.0': true,
  'v1.1': false,
  'v1.2': false,
  'v1.3': false,
};

export const featureRelease = {
  accounts: 'v1.0',
  organisation: 'v1.0',
  calendar: 'v1.0',
  items: 'v1.0',
  priorityList: 'v1.0',
  dashboards: 'v1.0',
  reminders: 'v1.0',
  history: 'v1.0',
  demoOrganisation: 'v1.0',
  teamChat: 'v1.1',
  announcements: 'v1.1',
  pushNotifications: 'v1.1',
  kpis: 'v1.2',
  money: 'v1.2',
  clients: 'v1.2',
  mcpServer: 'v1.3',
} as const satisfies Record<string, Release>;

export type Feature = keyof typeof featureRelease;

export function isFeatureEnabled(feature: Feature): boolean {
  return releaseEnabled[featureRelease[feature]];
}
