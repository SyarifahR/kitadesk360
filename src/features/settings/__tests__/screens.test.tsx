import { render, screen } from '@testing-library/react-native';

import { useSession } from '@/store/session';

import { MoreScreen } from '../screens/MoreScreen';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/auth/api', () => ({ signOut: jest.fn() }));
jest.mock('@/features/organisation/api', () => ({ listenToMembers: jest.fn(() => jest.fn()) }));
jest.mock('@/features/items/api', () => ({
  listenToMyNotices: jest.fn(() => jest.fn()),
  listenToAllMyNotices: jest.fn(() => jest.fn()),
}));

describe('MoreScreen', () => {
  it('shows the copyright line under the menu', async () => {
    const person = { uid: 'u1', fullName: 'Aina Rahman', username: 'aina', jobTitle: 'Sales Executive' as const, jobTitleOther: null, photo: null };
    useSession.setState({
      user: { uid: 'u1', email: 'aina@example.com', emailVerified: true },
      profile: { ...person, email: 'aina@example.com', orgId: 'org1', pendingOrgId: null, schemaVersion: 1 },
      member: { ...person, permission: 'member' },
      org: {
        id: 'org1',
        name: 'Acme Sales',
        ownerUid: 'u0',
        joinCode: 'KD-7F3K9Q',
        timeZone: 'Asia/Kuala_Lumpur',
        currency: 'MYR',
        workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
        salesVisibility: 'team',
        commissionRate: 0, leaderboard: false,
      },
    });
    await render(<MoreScreen />);
    expect(screen.getByRole('button', { name: /Appearance/ })).toBeTruthy();
    expect(screen.getByText('© 2026 Syarifah Radzi. All rights reserved.')).toBeTruthy();
  });
});
