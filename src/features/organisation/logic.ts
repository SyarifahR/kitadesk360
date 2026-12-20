export const JOIN_CODE_PREFIX = 'KD-';
export const JOIN_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const JOIN_CODE_LENGTH = 6;
export const JOIN_CODE_PATTERN = /^KD-[2-9A-HJKMNP-Z]{6}$/;

export const ORG_NAME_MIN = 2;
export const ORG_NAME_MAX = 60;

export const ORG_DEFAULTS = {
  timeZone: 'Asia/Kuala_Lumpur',
  currency: 'MYR',
  workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
} as const;

export const PERMISSIONS = ['owner', 'manager', 'member'] as const;
export type Permission = (typeof PERMISSIONS)[number];

export function generateJoinCode(randomBytes: (count: number) => Uint8Array): string {
  const alphabetSize = JOIN_CODE_ALPHABET.length;
  const limit = 256 - (256 % alphabetSize);
  let code = '';
  while (code.length < JOIN_CODE_LENGTH) {
    for (const byte of randomBytes(JOIN_CODE_LENGTH * 2)) {
      if (byte < limit && code.length < JOIN_CODE_LENGTH) {
        code += JOIN_CODE_ALPHABET[byte % alphabetSize];
      }
    }
  }
  return JOIN_CODE_PREFIX + code;
}

export function normalizeJoinCode(value: string): string {
  const compact = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = compact.startsWith('KD') ? compact.slice(2) : compact;
  return JOIN_CODE_PREFIX + body;
}

export function validateJoinCode(value: string): string | null {
  if (value.trim().length === 0) return 'Enter the join code from your manager.';
  if (!JOIN_CODE_PATTERN.test(normalizeJoinCode(value))) {
    return 'Join codes look like KD-7F3K9Q: KD- and 6 letters or numbers.';
  }
  return null;
}

export function normalizeOrgName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function validateOrgName(value: string): string | null {
  const name = normalizeOrgName(value);
  if (name.length === 0) return 'Enter a name for your organisation.';
  if (name.length < ORG_NAME_MIN) return `Use at least ${ORG_NAME_MIN} characters.`;
  if (name.length > ORG_NAME_MAX) return `Use ${ORG_NAME_MAX} characters or fewer.`;
  return null;
}

export function permissionLabel(permission: Permission): string {
  return { owner: 'Owner', manager: 'Manager', member: 'Member' }[permission];
}

export function canApproveRequests(permission: Permission | null | undefined): boolean {
  return permission === 'owner' || permission === 'manager';
}

export function canSeeJoinCode(permission: Permission | null | undefined): boolean {
  return permission === 'owner' || permission === 'manager';
}

export function canChangeJoinCode(permission: Permission | null | undefined): boolean {
  return permission === 'owner';
}

const permissionRank: Record<Permission, number> = { owner: 0, manager: 1, member: 2 };

export function sortMembers<T extends { permission: Permission; fullName: string }>(members: T[]): T[] {
  return [...members].sort(
    (a, b) =>
      permissionRank[a.permission] - permissionRank[b.permission] ||
      a.fullName.localeCompare(b.fullName, 'en', { sensitivity: 'base' }),
  );
}

export function formatTimeZone(timeZone: string): string {
  return timeZone.replace(/_/g, ' ');
}

export class JoinCodeNotFoundError extends Error {
  constructor() {
    super('We could not find a team with that code. Check it with your manager.');
    this.name = 'JoinCodeNotFoundError';
  }
}
