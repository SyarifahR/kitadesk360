import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SalesScreen } from '@/features/sales/screens/SalesScreen';
import { useSession } from '@/store/session';

import { createDeal, deleteDeal, editDeal, listenToClosedDeals, listenToDeal, listenToOpenDeals, moveDeal } from '../api';
import type { Deal } from '../logic';
import { DealFormScreen } from '../screens/DealFormScreen';
import { DealScreen } from '../screens/DealScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('../api', () => ({
  listenToOpenDeals: jest.fn(),
  listenToClosedDeals: jest.fn(),
  listenToDeal: jest.fn(),
  createDeal: jest.fn(() => Promise.resolve('new1')),
  editDeal: jest.fn(() => Promise.resolve()),
  moveDeal: jest.fn(() => Promise.resolve()),
  deleteDeal: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/claims/api', () => ({ listenToWaitingClaims: jest.fn(() => jest.fn()) }));
jest.mock('@/features/claims/components/ClaimsSection', () => ({ ClaimsSection: () => null }));
jest.mock('@/features/kpi/components/KpiSection', () => ({ KpiSection: () => null }));
jest.mock('@/features/clients/api', () => ({ listenToClients: jest.fn(() => jest.fn()), loadClient: jest.fn() }));
jest.mock('@/features/organisation/useMembers', () => {
  const members = [
    { uid: 'me', fullName: 'Aisyah Karim', permission: 'member', photo: null, jobTitle: 'Sales Executive', jobTitleOther: null },
    { uid: 'other', fullName: 'Arjun Nair', permission: 'member', photo: null, jobTitle: 'Account Manager', jobTitleOther: null },
  ];
  const state = { members, byUid: new Map(members.map((m) => [m.uid, m])), error: false };
  return { useMembers: () => state };
});

const NOW = Date.parse('2026-12-24T10:00:00+08:00');
const chairs: Deal = {
  id: 'd1',
  name: 'Waiting area chairs',
  clientId: 'c1',
  clientName: 'Dr Melati',
  value: 1250000,
  stage: 'proposal',
  expectedOn: '2026-12-20',
  ownerUid: 'me',
  notes: '',
  closedAt: null,
  createdBy: 'me',
  createdAt: 1,
};
const won: Deal = { ...chairs, id: 'd2', name: 'Bar stools', stage: 'won', value: 820000, closedAt: NOW - 1000 };
const theirs: Deal = { ...won, id: 'd3', name: 'Meeting room set', value: 2150000, ownerUid: 'other' };

function signIn(permission: 'owner' | 'manager' | 'member', org: object = {}) {
  useSession.setState({
    user: { uid: 'me', email: 'me@x.test', emailVerified: true },
    org: { id: 'org1', name: 'Acme', timeZone: 'Asia/Kuala_Lumpur', currency: 'MYR', salesVisibility: 'team', commissionRate: 2.5, ...org } as never,
    member: { uid: 'me', permission, fullName: 'Aisyah Karim' } as never,
  });
}

function show(deal: Deal) {
  jest.mocked(useLocalSearchParams).mockReturnValue({ id: deal.id });
  jest.mocked(listenToDeal).mockImplementation((_o, _i, onChange) => {
    onChange(deal);
    return jest.fn();
  });
}

const renderSales = () =>
  render(
    <GestureHandlerRootView>
      <SalesScreen />
    </GestureHandlerRootView>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  jest.mocked(useLocalSearchParams).mockReturnValue({ section: 'deals' });
  jest.mocked(listenToOpenDeals).mockImplementation((_o, _u, onChange) => {
    onChange([chairs]);
    return jest.fn();
  });
  jest.mocked(listenToClosedDeals).mockImplementation((_o, _u, _r, onChange) => {
    onChange([won, theirs]);
    return jest.fn();
  });
  signIn('member');
});

describe('Deals', () => {
  it('shows team revenue, my commission and the board to everyone', async () => {
    await renderSales();
    expect(listenToOpenDeals).toHaveBeenCalledWith('org1', null, expect.any(Function), expect.any(Function));
    expect(screen.getByLabelText('Team revenue won: RM 29,700')).toBeTruthy();
    expect(screen.getByText('Your commission: RM 205')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Waiting area chairs, RM 12,500, Dr Melati, You, Expected 20 Dec 2026, late, Proposal$/ })).toBeTruthy();
    await fireEvent.press(screen.getByText('Revenue by person'));
    expect(screen.getByText('Arjun Nair')).toBeTruthy();
    expect(screen.queryByText(/commission RM/)).toBeNull();
  });

  it('shows each person’s commission to Leaders only', async () => {
    signIn('manager');
    await renderSales();
    await fireEvent.press(screen.getByText('Revenue by person'));
    expect(screen.getByText('1 won · commission RM 537.50')).toBeTruthy();
  });

  it('asks only for my own deals when the Owner limits the numbers', async () => {
    signIn('member', { salesVisibility: 'leaders' });
    jest.mocked(listenToClosedDeals).mockImplementation((_o, _u, _r, onChange) => {
      onChange([won]);
      return jest.fn();
    });
    await renderSales();
    expect(listenToOpenDeals).toHaveBeenCalledWith('org1', 'me', expect.any(Function), expect.any(Function));
    expect(jest.mocked(listenToClosedDeals).mock.calls[0][1]).toBe('me');
    expect(screen.getByLabelText('Revenue you won: RM 8,200')).toBeTruthy();
    expect(screen.queryByText('Revenue by person')).toBeNull();
  });

  it('looks back a month but not ahead', async () => {
    await renderSales();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByText('November 2026')).toBeTruthy();
    const range = jest.mocked(listenToClosedDeals).mock.calls.at(-1)![2];
    expect(range).toEqual({ start: Date.parse('2026-11-01T00:00:00+08:00'), end: Date.parse('2026-12-01T00:00:00+08:00') });
  });
});

describe('DealScreen', () => {
  it('changes the stage and closes the deal now', async () => {
    show(chairs);
    await render(<DealScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Stage: Proposal' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Won' }));
    expect(moveDeal).toHaveBeenCalledWith('org1', 'd1', 'me', 'won', 'now');
  });

  it('is read-only for someone else’s deal', async () => {
    show(theirs);
    await render(<DealScreen />);
    expect(screen.getByText(/Only the PIC, a Leader or the Owner/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.queryByText(/Commission estimate/)).toBeNull();
  });

  it('hides the figures of an open deal as soon as I may not see them', async () => {
    show(theirs);
    await render(<DealScreen />);
    expect(screen.getByText(theirs.name)).toBeTruthy();
    await act(async () => signIn('member', { salesVisibility: 'leaders' }));
    expect(screen.queryByText(theirs.name)).toBeNull();
    expect(screen.getByText(/You cannot open this deal/)).toBeTruthy();
  });

  it('asks before deleting', async () => {
    show(chairs);
    await render(<DealScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(deleteDeal).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(deleteDeal).toHaveBeenCalledWith('org1', 'd1');
  });
});

describe('DealFormScreen', () => {
  it('adds a deal for yourself', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({});
    await render(<DealFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add deal' }));
    expect(createDeal).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Deal name'), 'Desks');
    await fireEvent.changeText(screen.getByLabelText('Value (RM)'), '9,800.50');
    await fireEvent.press(screen.getByRole('button', { name: 'Add deal' }));
    expect(createDeal).toHaveBeenCalledWith('org1', 'me', expect.objectContaining({ name: 'Desks', value: 980050, stage: 'lead', ownerUid: 'me', closedAt: null }));
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/deal/[id]', params: { id: 'new1' } });
  });

  it('keeps the closing time when a won deal is edited', async () => {
    show(won);
    await render(<DealFormScreen />);
    await fireEvent.changeText(screen.getByLabelText('Notes'), 'Paid');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(editDeal).toHaveBeenCalledWith('org1', won, 'me', expect.objectContaining({ notes: 'Paid', closedAt: won.closedAt }));
  });

  it('keeps a change someone else saved while the form was open', async () => {
    show(won);
    let send: (deal: Deal | null) => void = () => undefined;
    jest.mocked(listenToDeal).mockImplementation((_o, _id, onChange) => {
      send = onChange;
      onChange({ ...won, stage: 'negotiation', closedAt: null, value: 100000 });
      return jest.fn();
    });
    await render(<DealFormScreen />);
    await fireEvent.changeText(screen.getByLabelText('Notes'), 'Call first');
    await act(async () => send(won));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(editDeal).toHaveBeenCalledWith('org1', won, 'me', expect.objectContaining({ notes: 'Call first', stage: 'won', value: won.value, closedAt: won.closedAt }));
  });
});
