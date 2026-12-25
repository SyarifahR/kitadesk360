import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { listenToClosedDeals, listenToNewDeals } from '@/features/deals/api';
import type { Deal } from '@/features/deals/logic';
import { listenToDoneTeamItems } from '@/features/items/api';
import { useSession } from '@/store/session';

import { listenToTargets, setProposal, setTargets } from '../api';
import { KpiSection } from '../components/KpiSection';
import type { Numbers, Targets } from '../logic';
import { KpiFormScreen } from '../screens/KpiFormScreen';
import { KpiPersonScreen } from '../screens/KpiPersonScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('../api', () => ({ listenToTargets: jest.fn(), setTargets: jest.fn(() => Promise.resolve()), setProposal: jest.fn(() => Promise.resolve()) }));
jest.mock('@/features/deals/api', () => ({ listenToClosedDeals: jest.fn(), listenToNewDeals: jest.fn() }));
jest.mock('@/features/items/api', () => ({ listenToDoneTeamItems: jest.fn() }));
jest.mock('@/features/organisation/useMembers', () => {
  const members = [
    { uid: 'other', fullName: 'Arjun Nair', permission: 'member', photo: null },
    { uid: 'me', fullName: 'Aisyah Karim', permission: 'member', photo: null },
  ];
  const state = { members, byUid: new Map(members.map((m) => [m.uid, m])), error: false };
  return { useMembers: () => state };
});

const NOW = Date.parse('2026-12-24T10:00:00+08:00');
const goals: Numbers = { revenue: 2000000, deals: 2, leads: 5, meetings: 6, followUps: 4 };
const won = { id: 'd1', name: 'Stools', stage: 'won', value: 820000, ownerUid: 'me', closedAt: NOW - 1000, createdAt: NOW - 2000 } as Deal;
const theirs = { ...won, id: 'd2', value: 2150000, ownerUid: 'other' } as Deal;
let saved: Targets[] = [];

function signIn(permission: 'owner' | 'manager' | 'member', org: object = {}) {
  useSession.setState({
    user: { uid: 'me', email: 'me@x.test', emailVerified: true },
    org: {
      id: 'org1',
      name: 'Acme',
      timeZone: 'Asia/Kuala_Lumpur',
      currency: 'MYR',
      workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
      salesVisibility: 'team',
      commissionRate: 0,
      leaderboard: false,
      ...org,
    } as never,
    member: { uid: 'me', permission, fullName: 'Aisyah Karim' } as never,
  });
}

function renderSection() {
  const { org, member } = useSession.getState();
  return render(<KpiSection org={org!} uid="me" member={member!} />);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  saved = [
    { uid: 'me', month: '2026-12', targets: goals, proposal: null },
    { uid: 'other', month: '2026-12', targets: { ...goals, leads: 0, meetings: 0, followUps: 0, deals: 1 }, proposal: null },
  ];
  jest.mocked(listenToTargets).mockImplementation((_o, month, only, onChange) => {
    onChange(saved.filter((t) => t.month === month && (!only || t.uid === only)));
    return jest.fn();
  });
  jest.mocked(listenToClosedDeals).mockImplementation((_o, only, _r, onChange) => {
    onChange([won, theirs].filter((d) => !only || d.ownerUid === only));
    return jest.fn();
  });
  jest.mocked(listenToNewDeals).mockImplementation((_o, only, _r, onChange) => {
    onChange([won, theirs].filter((d) => !only || d.ownerUid === only));
    return jest.fn();
  });
  jest.mocked(listenToDoneTeamItems).mockImplementation((_o, _r, onChange) => {
    onChange([]);
    return jest.fn();
  });
  signIn('member');
});

describe('KPIs page', () => {
  it('shows my progress against my targets and the team', async () => {
    await renderSection();
    expect(screen.getByLabelText(/^Revenue won: RM 8,200 of RM 20,000, 41%, Behind/)).toBeTruthy();
    expect(screen.getByLabelText(/^Deals won: 1 of 2, 50%, On track/)).toBeTruthy();
    expect(screen.getByText('Conversion rate 100% (1 won, 0 lost)')).toBeTruthy();
    expect(screen.getByLabelText('Arjun Nair, RM 21,500 · 100% of targets, Achieved')).toBeTruthy();
    expect(screen.getByText('RM 29,700 of RM 40,000')).toBeTruthy();
    expect(screen.queryByText('Leaderboard')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Propose my targets' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/kpi-form', params: { uid: 'me', month: '2026-12' } });
  });

  it('ranks people when the Owner turned the leaderboard on', async () => {
    signIn('member', { leaderboard: true });
    await renderSection();
    expect(screen.getByText('Leaderboard')).toBeTruthy();
    expect(screen.getByLabelText(/^Number 1, Arjun Nair/)).toBeTruthy();
    expect(screen.getByLabelText(/^Number 2, Aisyah Karim \(you\)/)).toBeTruthy();
  });

  it('asks only for my own numbers when the Owner limits them', async () => {
    signIn('member', { salesVisibility: 'leaders' });
    await renderSection();
    expect(jest.mocked(listenToClosedDeals).mock.calls[0][1]).toBe('me');
    expect(jest.mocked(listenToNewDeals).mock.calls[0][1]).toBe('me');
    expect(jest.mocked(listenToTargets).mock.calls[0][2]).toBe('me');
    expect(screen.getByText('My KPIs')).toBeTruthy();
    expect(screen.queryByText('Team revenue')).toBeNull();
  });

  it('goes one month ahead for new targets, and past months cannot be changed', async () => {
    await renderSection();
    await fireEvent.press(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('January 2027')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    for (let i = 0; i < 2; i += 1) await fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByText('November 2026')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Propose my targets' })).toBeNull();
  });

  it('tells Leaders who proposed targets', async () => {
    saved = [{ uid: 'other', month: '2026-12', targets: null, proposal: goals }];
    signIn('manager');
    await renderSection();
    expect(screen.getByText(/1 person proposed targets/)).toBeTruthy();
    expect(screen.getByLabelText(/^Arjun Nair, .*Proposed targets$/)).toBeTruthy();
  });

  it('says so when the numbers cannot be loaded', async () => {
    jest.mocked(listenToDoneTeamItems).mockImplementation((_o, _r, _c, onError) => {
      onError(new Error('no'));
      return jest.fn();
    });
    await renderSection();
    expect(screen.getByText('Could not load the KPIs. Check your connection.')).toBeTruthy();
  });
});

describe('one person', () => {
  it('lets a Leader open and change targets', async () => {
    signIn('manager');
    jest.mocked(useLocalSearchParams).mockReturnValue({ uid: 'other', month: '2026-12' });
    await render(<KpiPersonScreen />);
    expect(screen.getByText('Arjun Nair')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Change targets' })).toBeTruthy();
  });

  it('is hidden from others when the numbers are limited', async () => {
    signIn('member', { salesVisibility: 'leaders' });
    jest.mocked(useLocalSearchParams).mockReturnValue({ uid: 'other' });
    await render(<KpiPersonScreen />);
    expect(screen.getByText('You cannot see these KPIs')).toBeTruthy();
    expect(listenToTargets).not.toHaveBeenCalled();
  });
});

describe('target form', () => {
  it('sends a member’s own numbers as a proposal', async () => {
    saved = [];
    await render(<KpiFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Send proposal' }));
    expect(screen.getByText('Fill in at least one target.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Revenue won (RM)'), '15000');
    await fireEvent.changeText(screen.getByLabelText('Meetings held'), '2.5');
    await fireEvent.press(screen.getByRole('button', { name: 'Send proposal' }));
    expect(setProposal).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Meetings held'), '3');
    await fireEvent.press(screen.getByRole('button', { name: 'Send proposal' }));
    expect(setProposal).toHaveBeenCalledWith(
      { orgId: 'org1', uid: 'me', month: '2026-12', exists: false, by: 'me' },
      { revenue: 1500000, deals: 0, leads: 0, meetings: 3, followUps: 0 },
    );
    expect(setTargets).not.toHaveBeenCalled();
  });

  it('lets a Leader agree to a proposal or turn it down', async () => {
    saved = [{ uid: 'other', month: '2027-01', targets: null, proposal: goals }];
    signIn('manager');
    jest.mocked(useLocalSearchParams).mockReturnValue({ uid: 'other', month: '2027-01' });
    await render(<KpiFormScreen />);
    expect(screen.getByLabelText('Revenue won (RM)').props.value).toBe('20000');
    await fireEvent.press(screen.getByRole('button', { name: 'Save targets' }));
    const where = { orgId: 'org1', uid: 'other', month: '2027-01', exists: true, by: 'me' };
    expect(setTargets).toHaveBeenCalledWith(where, goals);
    await screen.unmount();
    await render(<KpiFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Turn down the proposal' }));
    expect(setProposal).toHaveBeenCalledWith(where, null);
  });

  it('shows a proposal that arrives while a Leader is filling in the targets', async () => {
    saved = [];
    let send: (list: Targets[]) => void = () => undefined;
    jest.mocked(listenToTargets).mockImplementation((_o, month, _u, onChange) => {
      if (month === '2027-01') send = onChange;
      onChange([]);
      return jest.fn();
    });
    signIn('manager');
    jest.mocked(useLocalSearchParams).mockReturnValue({ uid: 'other', month: '2027-01' });
    await render(<KpiFormScreen />);
    await fireEvent.changeText(screen.getByLabelText('New leads'), '4');
    await act(async () => send([{ uid: 'other', month: '2027-01', targets: null, proposal: goals }]));
    expect(screen.getByLabelText('Revenue won (RM)').props.value).toBe('20000');
    expect(screen.getByLabelText('New leads').props.value).toBe('4');
  });

  it('copies last month’s targets', async () => {
    signIn('owner');
    jest.mocked(useLocalSearchParams).mockReturnValue({ uid: 'me', month: '2027-01' });
    await render(<KpiFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Copy December 2026' }));
    expect(screen.getByLabelText('New leads').props.value).toBe('5');
  });

  it('refuses another member’s targets, and past months', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ uid: 'other', month: '2026-12' });
    await render(<KpiFormScreen />);
    expect(screen.getByText('You cannot change these targets')).toBeTruthy();
    await screen.unmount();
    signIn('owner');
    jest.mocked(useLocalSearchParams).mockReturnValue({ uid: 'other', month: '2026-11' });
    await render(<KpiFormScreen />);
    expect(screen.getByText('You cannot change these targets')).toBeTruthy();
  });
});
