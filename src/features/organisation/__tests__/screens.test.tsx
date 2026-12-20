import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { UserProfile } from '@/features/auth/profile';
import { useSession } from '@/store/session';

import {
  approveJoinRequest,
  cancelJoinRequest,
  createOrganisation,
  finishJoining,
  findOrgByCode,
  listenToMembers,
  listenToMyJoinRequest,
  listenToPendingRequests,
  rejectJoinRequest,
  sendJoinRequest,
} from '../api';
import { JoinCodeNotFoundError } from '../logic';
import type { JoinRequest, Member, Organisation } from '../model';
import { CreateOrgScreen } from '../screens/CreateOrgScreen';
import { JoinOrgScreen } from '../screens/JoinOrgScreen';
import { TeamHomeScreen } from '../screens/TeamHomeScreen';
import { WaitingScreen } from '../screens/WaitingScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
}));

jest.mock('@/features/auth/api', () => ({
  USERS: 'kitadesk_users',
  signOut: jest.fn(() => Promise.resolve()),
  sendVerification: jest.fn(() => Promise.resolve()),
  refreshEmailVerified: jest.fn(() => Promise.resolve(true)),
}));

jest.mock('../api', () => ({
  createOrganisation: jest.fn(() => Promise.resolve('org1')),
  findOrgByCode: jest.fn(),
  sendJoinRequest: jest.fn(() => Promise.resolve()),
  cancelJoinRequest: jest.fn(() => Promise.resolve()),
  finishJoining: jest.fn(() => Promise.resolve()),
  approveJoinRequest: jest.fn(() => Promise.resolve()),
  rejectJoinRequest: jest.fn(() => Promise.resolve()),
  regenerateJoinCode: jest.fn(() => Promise.resolve('KD-ABCDEF')),
  listenToMyJoinRequest: jest.fn(() => jest.fn()),
  listenToPendingRequests: jest.fn(() => jest.fn()),
  listenToMembers: jest.fn(() => jest.fn()),
}));

const profile: UserProfile = {
  uid: 'u1',
  fullName: 'Hana Ismail',
  username: 'hana',
  email: 'hana@example.com',
  jobTitle: 'Head of Sales',
  jobTitleOther: null,
  orgId: null,
  pendingOrgId: null,
  schemaVersion: 1,
};

const org: Organisation = {
  id: 'org1',
  name: 'Acme Sales',
  ownerUid: 'u1',
  joinCode: 'KD-7F3K9Q',
  timeZone: 'Asia/Kuala_Lumpur',
  currency: 'MYR',
  workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
};

const request: JoinRequest = {
  uid: 'u2',
  fullName: 'Aina Rahman',
  username: 'aina',
  jobTitle: 'Sales Executive',
  jobTitleOther: null,
  orgName: 'Acme Sales',
  status: 'pending',
};

function member(permission: Member['permission'], uid = 'u1'): Member {
  return { uid, fullName: 'Hana Ismail', username: 'hana', jobTitle: 'Head of Sales', jobTitleOther: null, permission };
}

beforeEach(() => {
  jest.clearAllMocks();
  useSession.setState({
    user: { uid: 'u1', email: 'hana@example.com', emailVerified: true },
    profile,
    org: null,
    member: null,
  });
});

describe('CreateOrgScreen', () => {
  it('asks for a name before creating', async () => {
    await render(<CreateOrgScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Create organisation' }));
    expect(screen.getByText('Enter a name for your organisation.')).toBeTruthy();
    expect(createOrganisation).not.toHaveBeenCalled();
  });

  it('creates the organisation with the typed name', async () => {
    await render(<CreateOrgScreen />);
    await fireEvent.changeText(screen.getByLabelText('Organisation name'), 'Acme Sales');
    await fireEvent.press(screen.getByRole('button', { name: 'Create organisation' }));
    expect(createOrganisation).toHaveBeenCalledWith('Acme Sales', profile);
  });

  it('shows the defaults that can be changed later', async () => {
    await render(<CreateOrgScreen />);
    expect(screen.getByText(/Asia\/Kuala Lumpur · Currency MYR/)).toBeTruthy();
  });
});

describe('JoinOrgScreen', () => {
  it('checks the code format before looking it up', async () => {
    await render(<JoinOrgScreen />);
    await fireEvent.changeText(screen.getByLabelText('Join code'), 'KD-12');
    await fireEvent.press(screen.getByRole('button', { name: 'Find team' }));
    expect(screen.getByText(/Join codes look like KD-7F3K9Q/)).toBeTruthy();
    expect(findOrgByCode).not.toHaveBeenCalled();
  });

  it('says when no team has that code', async () => {
    jest.mocked(findOrgByCode).mockRejectedValueOnce(new JoinCodeNotFoundError());
    await render(<JoinOrgScreen />);
    await fireEvent.changeText(screen.getByLabelText('Join code'), 'kd-7f3k9q');
    await fireEvent.press(screen.getByRole('button', { name: 'Find team' }));
    expect(await screen.findByText(/could not find a team with that code/)).toBeTruthy();
  });

  it('confirms the team name, then sends the request', async () => {
    const found = { code: 'KD-7F3K9Q', orgId: 'org1', orgName: 'Acme Sales' };
    jest.mocked(findOrgByCode).mockResolvedValueOnce(found);
    await render(<JoinOrgScreen />);
    await fireEvent.changeText(screen.getByLabelText('Join code'), 'kd-7f3k9q');
    await fireEvent.press(screen.getByRole('button', { name: 'Find team' }));
    expect(await screen.findByText('Join Acme Sales?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Send join request' }));
    expect(sendJoinRequest).toHaveBeenCalledWith(found, profile);
  });
});

describe('WaitingScreen', () => {
  type Listener = (request: JoinRequest | null, fromCache: boolean) => void;

  function lastListener(): Listener {
    return jest.mocked(listenToMyJoinRequest).mock.calls.at(-1)![2] as Listener;
  }

  beforeEach(() => {
    useSession.setState({ profile: { ...profile, pendingOrgId: 'org1' } });
  });

  it('shows the pending request and lets the user cancel', async () => {
    await render(<WaitingScreen />);
    await act(async () => lastListener()({ ...request, uid: 'u1' }, false));
    expect(screen.getByText('Waiting for approval')).toBeTruthy();
    expect(screen.getByText(/has been sent/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel request' }));
    expect(cancelJoinRequest).toHaveBeenCalledWith('org1', 'u1');
  });

  it('finishes joining when the request is approved', async () => {
    await render(<WaitingScreen />);
    await act(async () => lastListener()({ ...request, uid: 'u1', status: 'approved' }, false));
    expect(finishJoining).toHaveBeenCalledWith('org1', 'u1');
  });

  it('explains a rejected request and offers another code', async () => {
    await render(<WaitingScreen />);
    await act(async () => lastListener()({ ...request, uid: 'u1', status: 'rejected' }, false));
    expect(screen.getByText('Request not approved')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Try another code' }));
    expect(cancelJoinRequest).toHaveBeenCalledWith('org1', 'u1');
  });
});

describe('TeamHomeScreen', () => {
  it('lets the Owner see the code and approve or reject requests', async () => {
    useSession.setState({ org, member: member('owner'), profile: { ...profile, orgId: 'org1' } });
    await render(<TeamHomeScreen />);
    expect(screen.getByText('KD-7F3K9Q')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New code' })).toBeTruthy();

    const onRequests = jest.mocked(listenToPendingRequests).mock.calls.at(-1)![1];
    await act(async () => onRequests([request]));
    expect(screen.getByText('1 waiting')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Approve' }));
    expect(approveJoinRequest).toHaveBeenCalledWith('org1', request, 'u1');
    await fireEvent.press(screen.getByRole('button', { name: 'Reject' }));
    expect(rejectJoinRequest).toHaveBeenCalledWith('org1', 'u2', 'u1');
  });

  it('lets a Manager approve and copy the code but not change it', async () => {
    useSession.setState({ org, member: member('manager'), profile: { ...profile, orgId: 'org1' } });
    await render(<TeamHomeScreen />);
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New code' })).toBeNull();
    expect(listenToPendingRequests).toHaveBeenCalled();
  });

  it('shows a Member the team without the code or requests', async () => {
    useSession.setState({ org, member: member('member'), profile: { ...profile, orgId: 'org1' } });
    await render(<TeamHomeScreen />);
    expect(screen.queryByText('KD-7F3K9Q')).toBeNull();
    expect(listenToPendingRequests).not.toHaveBeenCalled();
    const onMembers = jest.mocked(listenToMembers).mock.calls.at(-1)![1];
    await act(async () =>
      onMembers([member('member'), { ...member('owner', 'u9'), fullName: 'Zul Head', username: 'zul' }]),
    );
    expect(screen.getByText('Team (2)')).toBeTruthy();
    expect(screen.getByText('Hana Ismail (you)')).toBeTruthy();
    expect(screen.getByText('Owner')).toBeTruthy();
  });
});
