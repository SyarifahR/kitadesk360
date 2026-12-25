export const JOB_TITLES = [
  'Sales Executive',
  'Senior Sales Executive',
  'Account Manager',
  'Business Development Executive',
  'Team Lead',
  'Sales Manager',
  'Head of Sales',
  'Director',
  'Other',
] as const;

export type JobTitle = (typeof JOB_TITLES)[number];

export const COMMON_JOB_TITLES: readonly JobTitle[] = ['Sales Executive', 'Account Manager', 'Team Lead', 'Sales Manager'];

export function titleCase(value: string): string {
  return value.replace(/[^\s]+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

export function jobTitleChoices(titlesInUse: readonly string[]): string[] {
  const seen = new Set<string>(COMMON_JOB_TITLES.map((t) => t.toLowerCase()));
  const extra: string[] = [];
  for (const raw of titlesInUse) {
    const title = normalizeName(raw);
    const key = title.toLowerCase();
    if (!title || key === 'other' || seen.has(key)) continue;
    seen.add(key);
    extra.push(title);
  }
  return [...COMMON_JOB_TITLES, ...extra.sort((a, b) => a.localeCompare(b))];
}

export function jobTitleFromChoice(choice: string): { jobTitle: JobTitle; jobTitleOther: string } {
  const preset = JOB_TITLES.find((t) => t !== 'Other' && t === choice);
  return preset ? { jobTitle: preset, jobTitleOther: '' } : { jobTitle: 'Other', jobTitleOther: choice };
}

export const LIMITS = {
  fullNameMin: 2,
  fullNameMax: 60,
  usernameMin: 3,
  usernameMax: 20,
  jobTitleOtherMin: 2,
  jobTitleOtherMax: 40,
  passwordMin: 8,
  passwordMax: 128,
  emailMax: 254,
} as const;

const USERNAME_PATTERN = /^[a-z][a-z0-9_]{2,19}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeUsername(value: string): string {
  return value.trim().replace(/^@+/, '').toLowerCase();
}

export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function validateEmail(value: string): string | null {
  const email = normalizeEmail(value);
  if (!email) return 'Enter your email address.';
  if (email.length > LIMITS.emailMax || !EMAIL_PATTERN.test(email)) return 'Enter a valid email address.';
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return 'Enter a password.';
  if (value.length < LIMITS.passwordMin) return `Use at least ${LIMITS.passwordMin} characters.`;
  if (value.length > LIMITS.passwordMax) return `Use at most ${LIMITS.passwordMax} characters.`;
  if (!/[a-zA-Z]/.test(value) || !/[0-9]/.test(value)) return 'Use at least one letter and one number.';
  return null;
}

export function validateSignInPassword(value: string): string | null {
  return value ? null : 'Enter your password.';
}

export function validateFullName(value: string): string | null {
  const name = normalizeName(value);
  if (!name) return 'Enter your full name.';
  if (name.length < LIMITS.fullNameMin) return 'Your name looks too short.';
  if (name.length > LIMITS.fullNameMax) return `Use at most ${LIMITS.fullNameMax} characters.`;
  return null;
}

export function validateUsername(value: string): string | null {
  const username = normalizeUsername(value);
  if (!username) return 'Choose a username.';
  if (username.length < LIMITS.usernameMin || username.length > LIMITS.usernameMax) {
    return `Use ${LIMITS.usernameMin} to ${LIMITS.usernameMax} characters.`;
  }
  if (!/^[a-z]/.test(username)) return 'Start with a letter.';
  if (!USERNAME_PATTERN.test(username)) return 'Use only letters, numbers and underscores.';
  return null;
}

export function validateJobTitle(title: JobTitle | null, other: string): string | null {
  if (!title) return 'Choose your job title.';
  if (title !== 'Other') return null;
  const text = normalizeName(other);
  if (!text) return 'Enter your job title.';
  if (text.length < LIMITS.jobTitleOtherMin) return 'Your job title looks too short.';
  if (text.length > LIMITS.jobTitleOtherMax) return `Use at most ${LIMITS.jobTitleOtherMax} characters.`;
  return null;
}

export type ProfileDraft = {
  fullName: string;
  username: string;
  jobTitle: JobTitle | null;
  jobTitleOther: string;
};

export type ProfileErrors = Partial<Record<'fullName' | 'username' | 'jobTitle', string>>;

export function validateProfile(draft: ProfileDraft): ProfileErrors {
  const errors: ProfileErrors = {};
  const fullName = validateFullName(draft.fullName);
  const username = validateUsername(draft.username);
  const jobTitle = validateJobTitle(draft.jobTitle, draft.jobTitleOther);
  if (fullName) errors.fullName = fullName;
  if (username) errors.username = username;
  if (jobTitle) errors.jobTitle = jobTitle;
  return errors;
}

export function hasErrors(errors: object): boolean {
  return Object.values(errors).some(Boolean);
}

export type CleanProfile = {
  fullName: string;
  username: string;
  jobTitle: JobTitle;
  jobTitleOther: string | null;
};

export function cleanProfile(draft: ProfileDraft): CleanProfile {
  if (!draft.jobTitle) throw new Error('Job title is required');
  return {
    fullName: normalizeName(draft.fullName),
    username: normalizeUsername(draft.username),
    jobTitle: draft.jobTitle,
    jobTitleOther: draft.jobTitle === 'Other' ? titleCase(normalizeName(draft.jobTitleOther)) : null,
  };
}

export function displayJobTitle(profile: { jobTitle: JobTitle; jobTitleOther: string | null }): string {
  return profile.jobTitle === 'Other' && profile.jobTitleOther ? profile.jobTitleOther : profile.jobTitle;
}

export function firstName(fullName: string): string {
  return normalizeName(fullName).split(' ')[0] ?? '';
}

export class UsernameTakenError extends Error {
  constructor() {
    super('That username is already taken.');
    this.name = 'UsernameTakenError';
  }
}

const AUTH_MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': 'An account with this email already exists. Try signing in instead.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Choose a stronger password.',
  'auth/invalid-credential': 'The email or password is not correct.',
  'auth/wrong-password': 'The email or password is not correct.',
  'auth/user-not-found': 'The email or password is not correct.',
  'auth/user-disabled': 'This account has been turned off. Contact your organisation owner.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/network-request-failed': 'No internet connection. Check your connection and try again.',
  'auth/operation-not-allowed': 'Email sign-in is not turned on for this app yet.',
  'auth/requires-recent-login': 'Please sign in again to continue.',
  'permission-denied': 'You do not have permission to do that.',
  unavailable: 'The service is unavailable right now. Check your connection and try again.',
};

export class ShownError extends Error {}

export function isRefused(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'permission-denied';
}

export function friendlyError(error: unknown): string {
  if (error instanceof UsernameTakenError || error instanceof ShownError) return error.message;
  const code =
    typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
      ? error.code
      : null;
  if (code && AUTH_MESSAGES[code]) return AUTH_MESSAGES[code];
  return 'Something went wrong. Please try again.';
}

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn';
export type ProfileStatus = 'idle' | 'loading' | 'ready' | 'missing' | 'error';

export type OrgStatus = 'idle' | 'loading' | 'ready' | 'removed' | 'error';

export type Gate =
  | 'loading'
  | 'signedOut'
  | 'needsProfile'
  | 'needsOrg'
  | 'waiting'
  | 'removed'
  | 'ready'
  | 'error';

export function resolveGate(input: {
  authStatus: AuthStatus;
  profileStatus: ProfileStatus;
  orgId: string | null | undefined;
  pendingOrgId?: string | null;
  signingUp: boolean;
  orgStatus?: OrgStatus;
  loadedOrgId?: string | null;
}): Gate {
  if (input.authStatus === 'loading') return 'loading';
  if (input.authStatus === 'signedOut' || input.signingUp) return 'signedOut';
  if (input.profileStatus === 'missing') return 'needsProfile';
  if (input.profileStatus === 'error') return 'error';
  if (input.profileStatus !== 'ready') return 'loading';
  if (!input.orgId) return input.pendingOrgId ? 'waiting' : 'needsOrg';
  if (input.loadedOrgId !== input.orgId) return 'loading';
  if (input.orgStatus === 'ready') return 'ready';
  if (input.orgStatus === 'removed') return 'removed';
  if (input.orgStatus === 'error') return 'error';
  return 'loading';
}

export type PasswordChangeErrors = Partial<Record<'current' | 'next' | 'confirm', string>>;

export function validatePasswordChange(current: string, next: string, confirm: string): PasswordChangeErrors {
  const errors: PasswordChangeErrors = {};
  if (current.length === 0) errors.current = 'Enter your current password.';
  const nextProblem = validatePassword(next);
  if (nextProblem) errors.next = nextProblem;
  else if (next === current) errors.next = 'Choose a password different from your current one.';
  if (confirm !== next) errors.confirm = 'The passwords do not match.';
  return errors;
}

export function passwordChangeError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') return 'Your current password is not correct.';
  return friendlyError(error);
}

export const PHOTO_SIZE = 192;
export const PHOTO_MAX_CHARS = 60000;
export const PHOTO_PREFIX = 'data:image/jpeg;base64,';

export function squareCrop(
  width: number,
  height: number,
): { originX: number; originY: number; width: number; height: number } | null {
  if (width <= 0 || height <= 0 || width === height) return null;
  const size = Math.min(width, height);
  return {
    originX: Math.floor((width - size) / 2),
    originY: Math.floor((height - size) / 2),
    width: size,
    height: size,
  };
}

export function toPhotoDataUrl(base64: string): string {
  return PHOTO_PREFIX + base64.replace(/^data:[^,]*,/, '');
}

export function isValidPhoto(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= PHOTO_MAX_CHARS &&
    value.startsWith(PHOTO_PREFIX) &&
    /^[A-Za-z0-9+/=]+$/.test(value.slice(PHOTO_PREFIX.length))
  );
}

export class PhotoTooLargeError extends Error {
  constructor() {
    super('That photo is too large. Try a different one.');
    this.name = 'PhotoTooLargeError';
  }
}

export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
  return (first + last).toUpperCase();
}
