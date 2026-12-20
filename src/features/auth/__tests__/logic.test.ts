import {
  jobTitleChoices,
  jobTitleFromChoice,
  titleCase,
  cleanProfile,
  displayJobTitle,
  firstName,
  friendlyError,
  hasErrors,
  normalizeUsername,
  initials,
  isValidPhoto,
  passwordChangeError,
  PHOTO_MAX_CHARS,
  PHOTO_PREFIX,
  resolveGate,
  squareCrop,
  toPhotoDataUrl,
  UsernameTakenError,
  validateEmail,
  validateFullName,
  validatePasswordChange,
  validateJobTitle,
  validatePassword,
  validateProfile,
  validateSignInPassword,
  validateUsername,
} from '../logic';
import { parseUserProfile } from '../profile';

describe('validateEmail', () => {
  it('accepts normal addresses, ignoring case and spaces', () => {
    expect(validateEmail('  Aina@Example.com ')).toBeNull();
  });

  it('rejects empty and malformed addresses', () => {
    expect(validateEmail('')).toBe('Enter your email address.');
    expect(validateEmail('aina@')).toBe('Enter a valid email address.');
    expect(validateEmail('aina example.com')).toBe('Enter a valid email address.');
  });
});

describe('validatePassword', () => {
  it('needs 8 characters with a letter and a number', () => {
    expect(validatePassword('')).toBe('Enter a password.');
    expect(validatePassword('abc12')).toBe('Use at least 8 characters.');
    expect(validatePassword('abcdefgh')).toBe('Use at least one letter and one number.');
    expect(validatePassword('12345678')).toBe('Use at least one letter and one number.');
    expect(validatePassword('sales2026')).toBeNull();
  });

  it('only checks presence on sign-in', () => {
    expect(validateSignInPassword('')).toBe('Enter your password.');
    expect(validateSignInPassword('x')).toBeNull();
  });
});

describe('usernames', () => {
  it('normalises case, spaces and a leading @', () => {
    expect(normalizeUsername('  @Aina_K ')).toBe('aina_k');
  });

  it('enforces length, first letter and allowed characters', () => {
    expect(validateUsername('')).toBe('Choose a username.');
    expect(validateUsername('ab')).toBe('Use 3 to 20 characters.');
    expect(validateUsername('a'.repeat(21))).toBe('Use 3 to 20 characters.');
    expect(validateUsername('1aina')).toBe('Start with a letter.');
    expect(validateUsername('aina.k')).toBe('Use only letters, numbers and underscores.');
    expect(validateUsername('@Aina_K2')).toBeNull();
  });
});

describe('profile fields', () => {
  it('validates the full name', () => {
    expect(validateFullName('  ')).toBe('Enter your full name.');
    expect(validateFullName('A')).toBe('Your name looks too short.');
    expect(validateFullName('Aina Kamal')).toBeNull();
  });

  it('requires free text when the job title is Other', () => {
    expect(validateJobTitle(null, '')).toBe('Choose your job title.');
    expect(validateJobTitle('Other', ' ')).toBe('Enter your job title.');
    expect(validateJobTitle('Other', 'Key Account Lead')).toBeNull();
    expect(validateJobTitle('Sales Executive', '')).toBeNull();
  });

  it('collects errors for a whole draft', () => {
    const errors = validateProfile({ fullName: '', username: 'x', jobTitle: null, jobTitleOther: '' });
    expect(Object.keys(errors).sort()).toEqual(['fullName', 'jobTitle', 'username']);
    expect(hasErrors(errors)).toBe(true);
    expect(hasErrors({})).toBe(false);
  });

  it('cleans a valid draft and drops Other text when not needed', () => {
    expect(
      cleanProfile({ fullName: ' Aina   Kamal ', username: '@Aina', jobTitle: 'Team Lead', jobTitleOther: 'ignored' }),
    ).toEqual({ fullName: 'Aina Kamal', username: 'aina', jobTitle: 'Team Lead', jobTitleOther: null });
    expect(
      cleanProfile({ fullName: 'Aina', username: 'aina', jobTitle: 'Other', jobTitleOther: ' Key  Accounts ' }).jobTitleOther,
    ).toBe('Key Accounts');
  });

  it('shows the free-text title for Other', () => {
    expect(displayJobTitle({ jobTitle: 'Other', jobTitleOther: 'Key Accounts' })).toBe('Key Accounts');
    expect(displayJobTitle({ jobTitle: 'Director', jobTitleOther: null })).toBe('Director');
  });

  it('takes the first name', () => {
    expect(firstName('  Nur  Aina Kamal')).toBe('Nur');
  });
});

describe('friendlyError', () => {
  it('maps Firebase codes to plain messages', () => {
    expect(friendlyError({ code: 'auth/invalid-credential' })).toBe('The email or password is not correct.');
    expect(friendlyError({ code: 'auth/email-already-in-use' })).toMatch(/already exists/);
    expect(friendlyError(new UsernameTakenError())).toBe('That username is already taken.');
  });

  it('falls back to a generic message', () => {
    expect(friendlyError(new Error('boom'))).toBe('Something went wrong. Please try again.');
    expect(friendlyError(null)).toBe('Something went wrong. Please try again.');
  });
});

describe('resolveGate', () => {
  const base = { authStatus: 'signedIn', profileStatus: 'ready', orgId: null, signingUp: false } as const;

  it('waits while auth or profile loads', () => {
    expect(resolveGate({ ...base, authStatus: 'loading' })).toBe('loading');
    expect(resolveGate({ ...base, profileStatus: 'loading' })).toBe('loading');
  });

  it('routes signed-out users and users mid sign-up to the auth screens', () => {
    expect(resolveGate({ ...base, authStatus: 'signedOut' })).toBe('signedOut');
    expect(resolveGate({ ...base, profileStatus: 'missing', signingUp: true })).toBe('signedOut');
  });

  it('asks for a profile, then an organisation', () => {
    expect(resolveGate({ ...base, profileStatus: 'missing' })).toBe('needsProfile');
    expect(resolveGate(base)).toBe('needsOrg');
  });

  it('shows the waiting screen while a join request is pending', () => {
    expect(resolveGate({ ...base, pendingOrgId: 'org1' })).toBe('waiting');
  });

  it('waits for the organisation that matches the profile, then follows its status', () => {
    const inOrg = { ...base, orgId: 'org1' };
    expect(resolveGate(inOrg)).toBe('loading');
    expect(resolveGate({ ...inOrg, loadedOrgId: 'old', orgStatus: 'ready' })).toBe('loading');
    expect(resolveGate({ ...inOrg, loadedOrgId: 'org1', orgStatus: 'loading' })).toBe('loading');
    expect(resolveGate({ ...inOrg, loadedOrgId: 'org1', orgStatus: 'ready' })).toBe('ready');
    expect(resolveGate({ ...inOrg, loadedOrgId: 'org1', orgStatus: 'removed' })).toBe('removed');
    expect(resolveGate({ ...inOrg, loadedOrgId: 'org1', orgStatus: 'error' })).toBe('error');
  });

  it('reports a profile that failed to load', () => {
    expect(resolveGate({ ...base, profileStatus: 'error' })).toBe('error');
  });
});

describe('parseUserProfile', () => {
  const data = {
    fullName: 'Aina Kamal',
    username: 'aina',
    email: 'aina@example.com',
    jobTitle: 'Sales Executive',
    jobTitleOther: null,
    orgId: null,
    schemaVersion: 1,
  };

  it('reads a valid document', () => {
    expect(parseUserProfile('u1', data)).toEqual({ uid: 'u1', ...data, pendingOrgId: null, photo: null });
  });

  it('reads a pending join request from documents saved before it existed and after', () => {
    expect(parseUserProfile('u1', { ...data, pendingOrgId: 'org1' })?.pendingOrgId).toBe('org1');
    expect(parseUserProfile('u1', data)?.pendingOrgId).toBeNull();
  });

  it('rejects missing or broken documents', () => {
    expect(parseUserProfile('u1', undefined)).toBeNull();
    expect(parseUserProfile('u1', { ...data, jobTitle: 'Astronaut' })).toBeNull();
    expect(parseUserProfile('u1', { ...data, fullName: 5 })).toBeNull();
  });

  it('treats an empty orgId as no organisation', () => {
    expect(parseUserProfile('u1', { ...data, orgId: '' })?.orgId).toBeNull();
  });
});

describe('password change', () => {
  it('checks the three fields', () => {
    expect(validatePasswordChange('', 'short', 'other')).toEqual({
      current: 'Enter your current password.',
      next: 'Use at least 8 characters.',
      confirm: 'The passwords do not match.',
    });
    expect(validatePasswordChange('sales2026', 'sales2026', 'sales2026').next).toMatch(/different/);
    expect(validatePasswordChange('sales2026', 'deals2027', 'deals2027')).toEqual({});
  });

  it('explains a wrong current password', () => {
    expect(passwordChangeError({ code: 'auth/invalid-credential' })).toBe('Your current password is not correct.');
    expect(passwordChangeError({ code: 'auth/too-many-requests' })).toMatch(/Too many attempts/);
  });
});

describe('profile photo', () => {
  it('crops the middle square of a photo', () => {
    expect(squareCrop(400, 300)).toEqual({ originX: 50, originY: 0, width: 300, height: 300 });
    expect(squareCrop(300, 401)).toEqual({ originX: 0, originY: 50, width: 300, height: 300 });
    expect(squareCrop(200, 200)).toBeNull();
  });

  it('builds and checks JPEG data URLs', () => {
    expect(toPhotoDataUrl('QUJD')).toBe('data:image/jpeg;base64,QUJD');
    expect(toPhotoDataUrl('data:image/jpeg;base64,QUJD')).toBe('data:image/jpeg;base64,QUJD');
    expect(isValidPhoto('data:image/jpeg;base64,QUJD')).toBe(true);
    expect(isValidPhoto('data:image/png;base64,QUJD')).toBe(false);
    expect(isValidPhoto('data:image/jpeg;base64,<script>')).toBe(false);
    expect(isValidPhoto(PHOTO_PREFIX + 'A'.repeat(PHOTO_MAX_CHARS))).toBe(false);
    expect(isValidPhoto(null)).toBe(false);
  });

  it('makes initials for the avatar', () => {
    expect(initials('Aina binti Rahman')).toBe('AR');
    expect(initials('Testing')).toBe('T');
    expect(initials('  ')).toBe('?');
  });
});

describe('job titles', () => {
  it('capitalises only the first letter of each word', () => {
    expect(titleCase('project LEAD')).toBe('Project Lead');
    expect(titleCase('key  account exec')).toBe('Key  Account Exec');
  });

  it('lists the common titles first, then titles people in the team typed', () => {
    expect(jobTitleChoices(['Project Lead', 'Sales Executive', 'project lead', 'Director', 'Other', ''])).toEqual([
      'Sales Executive',
      'Account Manager',
      'Team Lead',
      'Sales Manager',
      'Director',
      'Project Lead',
    ]);
  });

  it('keeps preset titles as they are and stores others as typed titles', () => {
    expect(jobTitleFromChoice('Director')).toEqual({ jobTitle: 'Director', jobTitleOther: '' });
    expect(jobTitleFromChoice('Project Lead')).toEqual({ jobTitle: 'Other', jobTitleOther: 'Project Lead' });
  });
});
