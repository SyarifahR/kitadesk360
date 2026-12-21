import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useSession } from '@/store/session';

import {
  changePassword,
  createAccount,
  createProfile,
  requestPasswordReset,
  sendVerification,
  setProfilePhoto,
  signIn,
  updateProfile,
} from '../api';
import { UsernameTakenError } from '../logic';
import { pickProfilePhoto } from '../photo';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { SignInScreen } from '../screens/SignInScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { SignUpScreen } from '../screens/SignUpScreen';

const mockMembers: { members: { jobTitle: string; jobTitleOther: string | null }[] } = { members: [] };
jest.mock('@/features/organisation/useMembers', () => ({
  useMembers: () => ({ members: mockMembers.members, byUid: new Map(), error: false }),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
}));

jest.mock('../photo', () => ({
  pickProfilePhoto: jest.fn(() => Promise.resolve('data:image/jpeg;base64,QUJD')),
}));

jest.mock('@/config/demo', () => ({
  demoLogins: [{ key: 'head', label: 'Try as Head', email: 'head@demo.test', password: 'demo-pass-1' }],
  isDemoAccount: (email: string | null) => email === 'head@demo.test',
}));

jest.mock('../api', () => ({
  signIn: jest.fn(() => Promise.resolve()),
  createAccount: jest.fn(() => Promise.resolve()),
  createProfile: jest.fn(() => Promise.resolve()),
  sendVerification: jest.fn(() => Promise.resolve()),
  requestPasswordReset: jest.fn(() => Promise.resolve()),
  updateProfile: jest.fn(() => Promise.resolve()),
  changePassword: jest.fn(() => Promise.resolve()),
  setProfilePhoto: jest.fn(() => Promise.resolve()),
  signOut: jest.fn(() => Promise.resolve()),
  refreshEmailVerified: jest.fn(() => Promise.resolve(true)),
}));

beforeEach(() => {
  jest.clearAllMocks();
  useSession.setState({ signingUp: false, pendingProfile: null });
});

describe('SignInScreen', () => {
  it('shows field errors and does not call Firebase when empty', async () => {
    await render(<SignInScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your email address.')).toBeTruthy();
    expect(screen.getByText('Enter your password.')).toBeTruthy();
    expect(signIn).not.toHaveBeenCalled();
  });

  it('signs in with what was typed', async () => {
    await render(<SignInScreen />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'Aina@Example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'sales2026');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(signIn).toHaveBeenCalledWith('Aina@Example.com', 'sales2026');
  });

  it('shows a friendly message when Firebase rejects the login', async () => {
    jest.mocked(signIn).mockRejectedValueOnce({ code: 'auth/invalid-credential' });
    await render(<SignInScreen />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'aina@example.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'wrong');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('The email or password is not correct.')).toBeTruthy();
  });

  it('offers demo logins with the reset note', async () => {
    await render(<SignInScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Try as Head' }));
    expect(signIn).toHaveBeenCalledWith('head@demo.test', 'demo-pass-1');
    expect(screen.getByText('Demo data resets regularly.')).toBeTruthy();
  });
});

async function fillSignUp() {
  await fireEvent.changeText(screen.getByLabelText('Email'), 'aina@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'sales2026');
  await fireEvent.changeText(screen.getByLabelText('Full name'), 'Aina Kamal');
  await fireEvent.changeText(screen.getByLabelText('Username'), 'aina');
  await fireEvent.press(screen.getByRole('button', { name: 'Job title: Choose your job title' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Sales Executive' }));
}

describe('SignInScreen footer', () => {
  it('shows the copyright line', async () => {
    await render(<SignInScreen />);
    expect(screen.getByText('© 2026 Syarifah Radzi. All rights reserved.')).toBeTruthy();
  });
});

describe('SignUpScreen', () => {
  it('validates every field before creating an account', async () => {
    await render(<SignUpScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByText('Enter your email address.')).toBeTruthy();
    expect(screen.getByText('Choose your job title.')).toBeTruthy();
    expect(createAccount).not.toHaveBeenCalled();
  });

  it('creates the account, sends verification and saves the profile', async () => {
    await render(<SignUpScreen />);
    await fillSignUp();
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(createProfile).toHaveBeenCalled());
    expect(createAccount).toHaveBeenCalledWith('aina@example.com', 'sales2026');
    expect(sendVerification).toHaveBeenCalled();
    expect(createProfile).toHaveBeenCalledWith({
      fullName: 'Aina Kamal',
      username: 'aina',
      jobTitle: 'Sales Executive',
      jobTitleOther: null,
    });
    expect(useSession.getState().signingUp).toBe(false);
    expect(useSession.getState().pendingProfile).toBeNull();
  });

  it('lets people type their own job title, capitalising each word', async () => {
    await render(<SignUpScreen />);
    await fillSignUp();
    await fireEvent.press(screen.getByRole('button', { name: 'Job title: Sales Executive' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Other (type your own)' }));
    await fireEvent.changeText(screen.getByLabelText('Your job title'), 'project LEAD');
    expect(screen.getByLabelText('Your job title').props.value).toBe('Project Lead');
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
    expect(createProfile).toHaveBeenCalledWith(expect.objectContaining({ jobTitle: 'Other', jobTitleOther: 'Project Lead' }));
  });

  it('offers job titles that teammates typed before', async () => {
    mockMembers.members = [{ jobTitle: 'Other', jobTitleOther: 'Project Lead' }];
    try {
      await render(<SignUpScreen />);
      await fireEvent.press(screen.getByRole('button', { name: 'Job title: Choose your job title' }));
      expect(screen.getByRole('button', { name: 'Project Lead' })).toBeTruthy();
    } finally {
      mockMembers.members = [];
    }
  });

  it('keeps the draft for the profile screen when the username is taken', async () => {
    jest.mocked(createProfile).mockRejectedValueOnce(new UsernameTakenError());
    await render(<SignUpScreen />);
    await fillSignUp();
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(useSession.getState().pendingProfile).not.toBeNull());
    const pending = useSession.getState().pendingProfile;
    expect(pending?.errors.username).toBe('That username is already taken.');
    expect(pending?.draft.fullName).toBe('Aina Kamal');
    expect(useSession.getState().signingUp).toBe(false);
  });

  it('stays on the form when the email is already used', async () => {
    jest.mocked(createAccount).mockRejectedValueOnce({ code: 'auth/email-already-in-use' });
    await render(<SignUpScreen />);
    await fillSignUp();
    await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText(/already exists/)).toBeTruthy();
    expect(createProfile).not.toHaveBeenCalled();
    expect(useSession.getState().signingUp).toBe(false);
  });
});

describe('ForgotPasswordScreen', () => {
  it('shows the same message whether or not the account exists', async () => {
    jest.mocked(requestPasswordReset).mockRejectedValueOnce({ code: 'auth/user-not-found' });
    await render(<ForgotPasswordScreen />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'nobody@example.com');
    await fireEvent.press(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByText(/If an account exists for that email/)).toBeTruthy();
  });
});

describe('ProfileScreen', () => {
  const profile = {
    uid: 'u1',
    fullName: 'Aina Rahman',
    username: 'aina',
    email: 'aina@example.com',
    jobTitle: 'Sales Executive' as const,
    jobTitleOther: null,
    orgId: 'org1',
    pendingOrgId: null,
    photo: null,
    schemaVersion: 1,
  };

  beforeEach(() => {
    useSession.setState({ user: { uid: 'u1', email: 'aina@example.com', emailVerified: true }, profile });
  });

  it('saves edited details', async () => {
    await render(<ProfileScreen />);
    expect(screen.getByText('aina@example.com')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Full name'), 'Aina Binti Rahman');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(updateProfile).toHaveBeenCalledWith(profile, {
      fullName: 'Aina Binti Rahman',
      username: 'aina',
      jobTitle: 'Sales Executive',
      jobTitleOther: null,
    });
    expect(await screen.findByText('Profile saved.')).toBeTruthy();
  });

  it('shows a taken username on the field', async () => {
    jest.mocked(updateProfile).mockRejectedValueOnce(new UsernameTakenError());
    await render(<ProfileScreen />);
    await fireEvent.changeText(screen.getByLabelText('Username'), 'mei');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('That username is already taken.')).toBeTruthy();
  });

  it('does not offer a password change or an email check on a shared demo account', async () => {
    const demo = { ...profile, email: 'head@demo.test' };
    useSession.setState({ user: { uid: 'u1', email: 'head@demo.test', emailVerified: false }, profile: demo });
    await render(<ProfileScreen />);
    expect(screen.getByText(/shared demo account/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Change password' })).toBeNull();
    expect(screen.queryByText(/verif/i)).toBeNull();
  });

  it('checks the password fields before changing it', async () => {
    await render(<ProfileScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Change password' }));
    expect(screen.getByText('Enter your current password.')).toBeTruthy();
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('changes the password and explains a wrong current password', async () => {
    await render(<ProfileScreen />);
    await fireEvent.changeText(screen.getByLabelText('Current password'), 'sales2026');
    await fireEvent.changeText(screen.getByLabelText('New password'), 'deals2027');
    await fireEvent.changeText(screen.getByLabelText('Confirm new password'), 'deals2027');
    jest.mocked(changePassword).mockRejectedValueOnce({ code: 'auth/invalid-credential' });
    await fireEvent.press(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Your current password is not correct.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Change password' }));
    expect(changePassword).toHaveBeenLastCalledWith('sales2026', 'deals2027');
    expect(await screen.findByText('Password changed.')).toBeTruthy();
  });
});

describe('ProfileScreen photo', () => {
  const base = {
    uid: 'u1',
    fullName: 'Aina Rahman',
    username: 'aina',
    email: 'aina@example.com',
    jobTitle: 'Sales Executive' as const,
    jobTitleOther: null,
    orgId: 'org1',
    pendingOrgId: null,
    photo: null as string | null,
    schemaVersion: 1,
  };

  it('lets the person add a photo, or skip it', async () => {
    useSession.setState({ user: { uid: 'u1', email: 'aina@example.com', emailVerified: true }, profile: base });
    await render(<ProfileScreen />);
    expect(screen.getByText(/Optional/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove photo' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Add photo' }));
    expect(pickProfilePhoto).toHaveBeenCalled();
    expect(setProfilePhoto).toHaveBeenCalledWith(base, 'data:image/jpeg;base64,QUJD');
    expect(await screen.findByText('Photo saved.')).toBeTruthy();
  });

  it('saves nothing when the picker is cancelled', async () => {
    jest.mocked(pickProfilePhoto).mockResolvedValueOnce(null);
    useSession.setState({ user: { uid: 'u1', email: 'aina@example.com', emailVerified: true }, profile: base });
    await render(<ProfileScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Add photo' }));
    expect(setProfilePhoto).not.toHaveBeenCalled();
  });

  it('removes an existing photo', async () => {
    const withPhoto = { ...base, photo: 'data:image/jpeg;base64,QUJD' };
    useSession.setState({ user: { uid: 'u1', email: 'aina@example.com', emailVerified: true }, profile: withPhoto });
    await render(<ProfileScreen />);
    expect(screen.getByRole('button', { name: 'Change photo' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Remove photo' }));
    expect(setProfilePhoto).toHaveBeenCalledWith(withPhoto, null);
  });
});
