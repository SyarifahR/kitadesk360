import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { UserProfile } from '@/features/auth/profile';
import { useSession } from '@/store/session';

import {
  approveJoinRequest,
  cancelJoinRequest,
  changeMemberRole,
  createOrganisation,
  finishJoining,
  findOrgByCode,
  listenToMembers,
  listenToMyJoinRequest,
  listenToPendingRequests,
  rejectJoinRequest,
  removeMember,
  sendJoinRequest,
  updateOrganisation,
} from '../api';
import { JoinCodeNotFoundError } from '../logic';
import type { JoinRequest, Member, Organisation } from '../model';
import { CreateOrgScreen } from '../screens/CreateOrgScreen';
import { JoinOrgScreen } from '../screens/JoinOrgScreen';
import { HomeScreen } from '@/features/dashboard/screens/HomeScreen';

import { MembersScreen } from '../screens/MembersScreen';
import { OrganisationScreen } from '../screens/OrganisationScreen';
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

jest.mock('@/features/items/api', () => ({
  listenToMyNotices: jest.fn(() => jest.fn()),
  markNoticesRead: jest.fn(() => Promise.resolve()),
  listenToOpenItems: jest.fn(() => jest.fn()),
  listenToClosedItems: jest.fn(() => jest.fn()),
}));

jest.mock('@/features/history/api', () => ({ listenToActivity: jest.fn(() => jest.fn()) }));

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
  updateOrganisation: jest.fn(() => Promise.resolve()),
  changeMemberRole: jest.fn(() => Promise.resolve()),
  removeMember: jest.fn(() => Promise.resolve()),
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
  photo: null,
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
  salesVisibility: 'team',
  commissionRate: 0, leaderboard: false,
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
  return { uid, fullName: 'Hana Ismail', username: 'hana', jobTitle: 'Head of Sales', jobTitleOther: null, permission, photo: null };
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

function inOrg(permission: Member['permission']) {
  useSession.setState({ org, member: member(permission), profile: { ...profile, orgId: 'org1' } });
}

async function sendMembers(list: Member[]) {
  const onMembers = jest.mocked(listenToMembers).mock.calls.at(-1)![1];
  await act(async () => onMembers(list));
}

const aina = { ...member('member', 'u2'), fullName: 'Aina Rahman', username: 'aina' };
const mei = { ...member('manager', 'u3'), fullName: 'Mei Tan', username: 'mei' };

describe('HomeScreen', () => {
  it('greets the person and shows waiting requests to an Owner', async () => {
    inOrg('owner');
    await render(<HomeScreen />);
    expect(screen.getByText('Hi, Hana')).toBeTruthy();
    expect(screen.getByText('Acme Sales · Owner')).toBeTruthy();
    expect(screen.queryByText('Join requests')).toBeNull();
    const onRequests = jest.mocked(listenToPendingRequests).mock.calls.at(-1)![1];
    await act(async () => onRequests([request]));
    expect(screen.getByText('1 waiting')).toBeTruthy();
  });

  it('does not load requests for a Member', async () => {
    inOrg('member');
    await render(<HomeScreen />);
    expect(listenToPendingRequests).not.toHaveBeenCalled();
  });
});

describe('MembersScreen', () => {
  it('lets the Owner approve, reject, change roles and remove people', async () => {
    inOrg('owner');
    await render(<MembersScreen />);
    expect(screen.getByText('KD-7F3K9Q')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New code' })).toBeTruthy();

    const onRequests = jest.mocked(listenToPendingRequests).mock.calls.at(-1)![1];
    await act(async () => onRequests([request]));
    await fireEvent.press(screen.getByRole('button', { name: /^Approve / }));
    expect(approveJoinRequest).toHaveBeenCalledWith('org1', request, 'u1');
    await fireEvent.press(screen.getByRole('button', { name: /^Reject / }));
    expect(rejectJoinRequest).toHaveBeenCalledWith('org1', 'u2', 'u1');

    await sendMembers([member('owner'), aina, mei]);
    expect(screen.getByText('Team (3)')).toBeTruthy();
    expect(screen.getByText('Hana Ismail (you)')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^Make .* a Leader$/ }));
    expect(changeMemberRole).toHaveBeenCalledWith('org1', 'u2', 'manager');
    await fireEvent.press(screen.getByRole('button', { name: 'Make Mei Tan a Member' }));
    expect(changeMemberRole).toHaveBeenCalledWith('org1', 'u3', 'member');

    await fireEvent.press(screen.getAllByRole('button', { name: /^Remove / })[0]);
    expect(screen.getByText(/Remove Mei Tan\?/)).toBeTruthy();
    expect(removeMember).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, remove' }));
    expect(removeMember).toHaveBeenCalledWith('org1', 'u3');
  });

  it('lets a Leader remove Members only, without role changes or a new code', async () => {
    inOrg('manager');
    useSession.setState({ member: { ...member('manager'), uid: 'u1' } });
    await render(<MembersScreen />);
    expect(screen.getByRole('button', { name: 'Copy code' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New code' })).toBeNull();
    await sendMembers([{ ...member('owner', 'u9'), fullName: 'Zul Head' }, aina, mei]);
    expect(screen.queryByRole('button', { name: /Make/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(1);
  });

  it('shows a Member the team without the code, requests or actions', async () => {
    inOrg('member');
    await render(<MembersScreen />);
    expect(screen.queryByText('KD-7F3K9Q')).toBeNull();
    expect(listenToPendingRequests).not.toHaveBeenCalled();
    await sendMembers([member('member'), { ...member('owner', 'u9'), fullName: 'Zul Head', username: 'zul' }]);
    expect(screen.getByText('Owner')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Remove / })).toBeNull();
  });
});

describe('OrganisationScreen', () => {
  it('lets the Owner pick times and save settings', async () => {
    inOrg('owner');
    await render(<OrganisationScreen />);
    await fireEvent.changeText(screen.getByLabelText('Organisation name'), 'Acme Sales East');
    await fireEvent.press(screen.getByRole('button', { name: 'Start: 9:00 AM' }));
    await fireEvent.press(screen.getByRole('button', { name: '8:30 AM' }));
    expect(screen.getByRole('button', { name: 'Start: 8:30 AM' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Saturday' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save settings' }));
    expect(updateOrganisation).toHaveBeenCalledWith(org, {
      name: 'Acme Sales East',
      timeZone: 'Asia/Kuala_Lumpur',
      currency: 'MYR',
      workingHours: { start: '08:30', end: '18:00', days: [1, 2, 3, 4, 5, 6] },
      salesVisibility: 'team',
      commissionRate: 0,
      leaderboard: false,
    });
    expect(await screen.findByText('Settings saved.')).toBeTruthy();
  });

  it('lets the Owner limit sales numbers and set a commission rate', async () => {
    inOrg('owner');
    await render(<OrganisationScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Who can see sales numbers: Everyone in the team' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Only the person and Leaders' }));
    await fireEvent.changeText(screen.getByLabelText('Commission rate (%)'), '150');
    await fireEvent.press(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByText(/Enter a number from 0 to 100/)).toBeTruthy();
    expect(updateOrganisation).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Commission rate (%)'), '2.5');
    await fireEvent.press(screen.getByRole('switch', { name: 'Leaderboard' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save settings' }));
    expect(updateOrganisation).toHaveBeenCalledWith(org, expect.objectContaining({ salesVisibility: 'leaders', commissionRate: 2.5, leaderboard: true }));
  });

  it('keeps a setting saved in another tab when I save something else', async () => {
    inOrg('owner');
    await render(<OrganisationScreen />);
    await act(async () => useSession.setState({ org: { ...org, salesVisibility: 'leaders' } }));
    await fireEvent.changeText(screen.getByLabelText('Commission rate (%)'), '4');
    await fireEvent.press(screen.getByRole('button', { name: 'Save settings' }));
    expect(jest.mocked(updateOrganisation).mock.lastCall![1]).toMatchObject({ salesVisibility: 'leaders', commissionRate: 4 });
  });

  it('stops the Owner saving impossible hours', async () => {
    inOrg('owner');
    await render(<OrganisationScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'End: 6:00 PM' }));
    expect(screen.queryByRole('button', { name: '7:00 AM' })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('End hour'), '7');
    await fireEvent.press(screen.getByRole('radio', { name: 'AM' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Set 7:00 AM' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save settings' }));
    expect(screen.getByText('End time must be after the start time.')).toBeTruthy();
    expect(updateOrganisation).not.toHaveBeenCalled();
  });

  it('shows Managers and Members a read-only summary', async () => {
    inOrg('manager');
    await render(<OrganisationScreen />);
    expect(screen.getByText('Asia/Kuala Lumpur')).toBeTruthy();
    expect(screen.getByText('9:00 AM to 6:00 PM, Mon to Fri')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save settings' })).toBeNull();
  });
});
