import { fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import type { Item } from '@/features/items/logic';
import { SalesScreen } from '@/features/sales/screens/SalesScreen';
import { useSession } from '@/store/session';

import { addFoundNames, createClient, deleteClient, editClient, listenToClient, listenToClients, loadClient, loadClientItems, loadItemsWithOldNames } from '../api';
import type { Client } from '../logic';
import { ClientFormScreen } from '../screens/ClientFormScreen';
import { ClientScreen } from '../screens/ClientScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: jest.fn(() => ({})),
  useIsFocused: jest.fn(() => true),
}));
jest.mock('@/features/items/api', () => ({ deleteItem: jest.fn(), loadItem: jest.fn() }));
jest.mock('../api', () => ({
  listenToClients: jest.fn(),
  listenToClient: jest.fn(),
  loadClient: jest.fn(),
  createClient: jest.fn(() => Promise.resolve('new1')),
  editClient: jest.fn(() => Promise.resolve()),
  deleteClient: jest.fn(() => Promise.resolve()),
  loadClientItems: jest.fn(() => Promise.resolve([])),
  loadItemsWithOldNames: jest.fn(() => Promise.resolve([])),
  addFoundNames: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/claims/api', () => ({ listenToWaitingClaims: jest.fn(() => jest.fn()) }));
jest.mock('@/features/claims/components/ClaimsSection', () => ({ ClaimsSection: () => null }));
jest.mock('@/features/kpi/components/KpiSection', () => ({ KpiSection: () => null }));
jest.mock('@/features/deals/api', () => ({
  listenToOpenDeals: jest.fn(() => jest.fn()),
  listenToClosedDeals: jest.fn(() => jest.fn()),
  listenToDeal: jest.fn(() => jest.fn()),
  loadClientDeals: jest.fn(() => Promise.resolve([])),
}));
jest.mock('@/features/organisation/useMembers', () => {
  const state = { members: [], byUid: new Map([['boss', { uid: 'boss', fullName: 'Nadia Rahman' }]]), error: false };
  return { useMembers: () => state };
});

const melati: Client = { id: 'c1', name: 'Dr Melati', company: 'Melati Clinic', phone: '012-000 0102', email: null, notes: 'Parking at the back', createdBy: 'boss', createdAt: 1 };
const visit = {
  id: 'i1',
  type: 'appointment',
  title: 'Site visit',
  status: 'todo',
  startAt: Date.now(),
  endAt: null,
  clientId: null,
  clientName: 'Encik Bayu',
  clientPhone: '012-000 0101',
  createdBy: 'me',
  picUid: 'me',
  acceptedUids: ['me'],
  visibility: 'team',
  legacy: false,
  schemaVersion: 4,
} as unknown as Item;

function signIn(uid: string, permission: 'owner' | 'manager' | 'member') {
  useSession.setState({
    user: { uid, email: `${uid}@x.test`, emailVerified: true },
    org: { id: 'org1', name: 'Acme', timeZone: 'Asia/Kuala_Lumpur' } as never,
    member: { uid, permission, fullName: uid } as never,
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  jest.mocked(listenToClients).mockImplementation((_o, onChange) => {
    onChange([melati]);
    return jest.fn();
  });
  jest.mocked(listenToClient).mockImplementation((_o, _i, onChange) => {
    onChange(melati);
    return jest.fn();
  });
  signIn('me', 'member');
});

describe('Clients list', () => {
  beforeEach(() => jest.mocked(useLocalSearchParams).mockReturnValue({ section: 'clients' }));

  it('searches and opens a client', async () => {
    await render(<SalesScreen />);
    await fireEvent.changeText(screen.getByLabelText('1 client'), 'nobody');
    expect(screen.getByText('No client matches “nobody”.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('1 client'), 'clinic');
    await fireEvent.press(screen.getByRole('button', { name: 'Dr Melati, Melati Clinic' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/client/[id]', params: { id: 'c1' } });
    expect(screen.queryByText(/found in your appointments/)).toBeNull();
  });

  it('shows old names first and adds only the ticked ones', async () => {
    jest.mocked(loadItemsWithOldNames).mockResolvedValue([visit, { ...visit, id: 'i2', clientName: 'Hidden person', clientPhone: null, visibility: 'private' }]);
    await render(<SalesScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: '2 names found in your appointments' }));
    expect(addFoundNames).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Bring over 1 name' }));
    const names = jest.mocked(addFoundNames).mock.calls[0][2];
    expect(names.map((n) => n.name)).toEqual(['Encik Bayu']);
    expect(screen.getByText('1 name found in your appointments')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tick at least one name' })).toBeDisabled();
  });
});

describe('ClientScreen', () => {
  beforeEach(() => jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'c1' }));

  it('shows the details and linked items, without changes for another Member', async () => {
    jest.mocked(loadClientItems).mockResolvedValue([visit]);
    await render(<ClientScreen />);
    expect(screen.getByText('Added by Nadia Rahman')).toBeTruthy();
    expect(await screen.findByText('Site visit')).toBeTruthy();
    for (const name of ['Edit', 'Delete']) expect(screen.queryByRole('button', { name })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'New appointment' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/item/new', params: { type: 'appointment', client: 'c1' } });
  });

  it('asks a Leader before deleting', async () => {
    signIn('lead', 'manager');
    await render(<ClientScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(deleteClient).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(deleteClient).toHaveBeenCalledWith('org1', 'c1');
  });
});

describe('ClientFormScreen', () => {
  it('warns about a client already in the list but still saves', async () => {
    await render(<ClientFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add client' }));
    expect(createClient).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Dr Melati');
    expect(screen.getByText(/already in the list/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add client' }));
    expect(createClient).toHaveBeenCalledWith('org1', 'me', expect.objectContaining({ name: 'Dr Melati', phone: null }));
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/client/[id]', params: { id: 'new1' } });
  });

  it('edits for a Leader and stays closed to other Members', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'c1' });
    jest.mocked(loadClient).mockResolvedValue(melati);
    const view = await render(<ClientFormScreen />);
    expect(await screen.findByText('You cannot change this client')).toBeTruthy();
    await view.unmount();
    signIn('lead', 'manager');
    await render(<ClientFormScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Company'), 'New Clinic');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(editClient).toHaveBeenCalledWith('org1', melati, 'lead', expect.objectContaining({ company: 'New Clinic' }));
  });
});
