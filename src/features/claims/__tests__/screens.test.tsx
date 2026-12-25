import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { pushBroadcast } from '@/features/notifications/api';
import { useSession } from '@/store/session';

import { changeClaim, decideClaim, deleteClaim, listenToClaim, listenToMonthClaims, listenToMyClaims, listenToWaitingClaims, sendClaim } from '../api';
import { ClaimsSection } from '../components/ClaimsSection';
import type { Claim } from '../logic';
import { ReaderError } from '../scan/reader.types';
import { chooseReceiptPhoto, takeReceiptPhoto } from '../scan/receiptPhoto';
import { ClaimFormScreen } from '../screens/ClaimFormScreen';
import { ClaimScreen } from '../screens/ClaimScreen';

const mockRead = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('../api', () => ({
  listenToMyClaims: jest.fn(),
  listenToMonthClaims: jest.fn(),
  listenToWaitingClaims: jest.fn(),
  listenToClaim: jest.fn(),
  sendClaim: jest.fn(() => Promise.resolve('new1')),
  changeClaim: jest.fn(() => Promise.resolve()),
  decideClaim: jest.fn(() => Promise.resolve()),
  deleteClaim: jest.fn(() => Promise.resolve()),
}));
jest.mock('../scan/receiptPhoto', () => ({ hasCamera: true, takeReceiptPhoto: jest.fn(), chooseReceiptPhoto: jest.fn() }));
jest.mock('../scan/useReceiptReader', () => ({ useReceiptReader: () => ({ host: null, read: mockRead }) }));
jest.mock('@/features/notifications/api', () => ({ pushBroadcast: jest.fn(() => Promise.resolve()) }));
jest.mock('@/features/clients/components/ClientField', () => ({ ClientField: () => null }));
jest.mock('@/features/organisation/useMembers', () => {
  const members = [
    { uid: 'me', fullName: 'Aisyah Karim', permission: 'member', photo: null },
    { uid: 'other', fullName: 'Arjun Nair', permission: 'member', photo: null },
    { uid: 'lead', fullName: 'Daniel Lim', permission: 'manager', photo: null },
    { uid: 'boss', fullName: 'Nadia Rahman', permission: 'owner', photo: null },
  ];
  const state = { members, byUid: new Map(members.map((m) => [m.uid, m])), error: false };
  return { useMembers: () => state };
});

const NOW = Date.parse('2026-12-25T10:00:00+08:00');
const claim = (patch: Partial<Claim> = {}): Claim => ({
  id: 'c1',
  uid: 'me',
  category: 'petrol',
  amount: 7000,
  day: '2026-12-21',
  clientId: null,
  clientName: 'Mr Raj',
  notes: 'Klang',
  status: 'submitted',
  decidedBy: null,
  decidedAt: null,
  reason: null,
  createdAt: 1,
  ...patch,
});
let saved: Claim[] = [];

function signIn(permission: 'owner' | 'manager' | 'member', uid = 'me') {
  useSession.setState({
    user: { uid, email: 'me@x.test', emailVerified: true },
    org: { id: 'org1', name: 'Acme', timeZone: 'Asia/Kuala_Lumpur', currency: 'MYR' } as never,
    member: { uid, permission, fullName: 'Me' } as never,
  });
}

function renderSection() {
  const { org, member, user } = useSession.getState();
  return render(<ClaimsSection org={org!} uid={user!.uid} member={member!} />);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  jest.mocked(router.canGoBack).mockReturnValue(true);
  saved = [claim(), claim({ id: 'c2', category: 'toll', amount: 1240, status: 'approved' }), claim({ id: 'c3', amount: 5500, day: '2026-11-20', status: 'approved' }), claim({ id: 'c4', uid: 'other', category: 'parking', amount: 900 })];
  jest.mocked(listenToMyClaims).mockImplementation((_o, uid, onChange) => {
    onChange(saved.filter((c) => c.uid === uid));
    return jest.fn();
  });
  jest.mocked(listenToMonthClaims).mockImplementation((_o, month, onChange) => {
    onChange(saved.filter((c) => c.day.startsWith(month)));
    return jest.fn();
  });
  jest.mocked(listenToWaitingClaims).mockImplementation((_o, onChange) => {
    onChange(saved.filter((c) => c.status === 'submitted'));
    return jest.fn();
  });
  jest.mocked(listenToClaim).mockImplementation((_o, id, onChange) => {
    onChange(saved.find((c) => c.id === id) ?? null);
    return jest.fn();
  });
  signIn('member');
});

describe('claims list', () => {
  it('shows a member only their own claims for the month', async () => {
    await renderSection();
    expect(screen.getByLabelText('Submitted: RM 70')).toBeTruthy();
    expect(screen.getByLabelText('Approved: RM 12.40')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Petrol, RM 70, 21 Dec 2026 · Mr Raj, Submitted' })).toBeTruthy();
    expect(screen.queryByText('Team claims')).toBeNull();
    expect(screen.queryByText(/Waiting for your approval/)).toBeNull();
    expect(listenToMonthClaims).not.toHaveBeenCalled();
    expect(listenToWaitingClaims).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByLabelText('Approved: RM 55')).toBeTruthy();
  });

  it('gives Leaders the claims to approve, without their own, and totals per person', async () => {
    signIn('manager', 'lead');
    saved.push(claim({ id: 'c5', uid: 'lead' }));
    await renderSection();
    expect(screen.getByText('Waiting for your approval (2)')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Aisyah Karim, Approved RM 12.40 · waiting RM 70, 2 claims' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Toll, RM 12.40/ }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/claim/[id]', params: { id: 'c2' } });
  });
});

describe('claim form', () => {
  it('checks the form, sends the claim and tells Leaders and the Owner', async () => {
    await render(<ClaimFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Send claim' }));
    expect(screen.getByText('Choose what the money was for.')).toBeTruthy();
    expect(sendClaim).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Parking' }));
    await fireEvent.changeText(screen.getByLabelText('Amount (RM)'), '9.50');
    await fireEvent.press(screen.getByRole('button', { name: 'Send claim' }));
    expect(sendClaim).toHaveBeenCalledWith('org1', 'me', { category: 'parking', amount: 950, day: '2026-12-25', clientId: null, clientName: null, notes: '' });
    expect(pushBroadcast).toHaveBeenCalledWith('org1', expect.objectContaining({ topic: 'claimSent', toUids: ['lead', 'boss'], text: 'Parking, RM 9.50, 25 Dec 2026', claim: 'new1' }));
    expect(router.back).toHaveBeenCalled();
  });

  it('fills in from a scanned receipt', async () => {
    jest.mocked(takeReceiptPhoto).mockResolvedValue({ status: 'ok', base64: 'abc' });
    mockRead.mockResolvedValue('PETRONAS AMPANG\n21/12/2026\nTOTAL RM 70.00');
    await render(<ClaimFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
    expect(await screen.findByText(/^Filled in the amount, date, category and shop name/)).toBeTruthy();
    expect(screen.getByLabelText('Amount (RM)').props.value).toBe('70');
    expect(screen.getByLabelText('Notes').props.value).toBe('Petronas Ampang');
  });

  it('explains a blocked camera, no internet and a bad photo, and does nothing when cancelled', async () => {
    jest.mocked(takeReceiptPhoto).mockResolvedValue({ status: 'denied' });
    await render(<ClaimFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
    expect(await screen.findByText(/camera is switched off/)).toBeTruthy();
    jest.mocked(chooseReceiptPhoto).mockResolvedValue({ status: 'ok', base64: 'abc' });
    mockRead.mockRejectedValue(new ReaderError(true));
    await fireEvent.press(screen.getByRole('button', { name: 'Choose photo' }));
    expect(await screen.findByText(/needs the internet the first time/)).toBeTruthy();
    jest.mocked(chooseReceiptPhoto).mockRejectedValue(new Error('bad'));
    await fireEvent.press(screen.getByRole('button', { name: 'Choose photo' }));
    expect(await screen.findByText(/Could not open that photo/)).toBeTruthy();
    jest.mocked(chooseReceiptPhoto).mockResolvedValue({ status: 'cancelled' });
    await fireEvent.press(screen.getByRole('button', { name: 'Choose photo' }));
    expect(screen.queryByText(/Could not open that photo/)).toBeNull();
  });

  it('ignores a scan I stopped', async () => {
    let finish: (text: string) => void = () => undefined;
    jest.mocked(chooseReceiptPhoto).mockResolvedValue({ status: 'ok', base64: 'abc' });
    mockRead.mockImplementation((_photo, onProgress) => {
      onProgress({ stage: 'reading', value: 0.4 });
      return new Promise((resolve) => {
        finish = resolve;
      });
    });
    await render(<ClaimFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Choose photo' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Stop' }));
    await act(async () => finish('TOTAL 99.00'));
    expect(screen.getByLabelText('Amount (RM)').props.value).toBe('');
  });

  it('sends a rejected claim again, and refuses an approved one', async () => {
    saved = [claim({ status: 'rejected', reason: 'Wrong amount' })];
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'c1' });
    await render(<ClaimFormScreen />);
    expect(screen.getByText('Rejected: Wrong amount')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Amount (RM)'), '65');
    await fireEvent.press(screen.getByRole('button', { name: 'Send again' }));
    expect(changeClaim).toHaveBeenCalledWith('org1', 'c1', 'me', expect.objectContaining({ amount: 6500 }));
    expect(pushBroadcast).toHaveBeenCalledWith('org1', expect.objectContaining({ title: 'sent a claim again' }));
    await screen.unmount();
    saved = [claim({ status: 'approved' })];
    await render(<ClaimFormScreen />);
    expect(screen.getByText('You cannot change this claim')).toBeTruthy();
  });
});

describe('one claim', () => {
  beforeEach(() => jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'c1' }));

  it('lets a Leader approve, and tells the person', async () => {
    signIn('manager', 'lead');
    await render(<ClaimScreen />);
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Approve' }));
    expect(decideClaim).toHaveBeenCalledWith('org1', saved[0], 'lead', 'approved', null);
    expect(pushBroadcast).toHaveBeenCalledWith('org1', expect.objectContaining({ topic: 'claimAnswer', toUids: ['me'], title: 'approved your claim' }));
  });

  it('needs a reason to reject', async () => {
    signIn('owner', 'boss');
    await render(<ClaimScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Reject' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Reject claim' }));
    expect(decideClaim).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Reason'), ' Wrong date ');
    await fireEvent.press(screen.getByRole('button', { name: 'Reject claim' }));
    expect(decideClaim).toHaveBeenCalledWith('org1', saved[0], 'boss', 'rejected', 'Wrong date');
  });

  it('lets me edit or delete my own, but not decide it', async () => {
    await render(<ClaimScreen />);
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(deleteClaim).toHaveBeenCalledWith('org1', 'c1');
  });

  it('stays hidden from other members, even when the browser still has a copy', async () => {
    signIn('member', 'other');
    await render(<ClaimScreen />);
    expect(screen.getByText(/You cannot open this claim/)).toBeTruthy();
    expect(screen.queryByText('RM 70')).toBeNull();
    expect(screen.queryByText('Klang')).toBeNull();
  });

  it('is closed for the person once approved', async () => {
    saved = [claim({ status: 'approved', decidedBy: 'boss', decidedAt: NOW })];
    await render(<ClaimScreen />);
    expect(screen.getByText('Nadia Rahman · 25 Dec 2026')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });
});
