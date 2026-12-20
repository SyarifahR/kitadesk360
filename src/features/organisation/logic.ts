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
  if (value.trim().length === 0) return 'Enter the join code from your team leader.';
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
  return { owner: 'Owner', manager: 'Leader', member: 'Member' }[permission];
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
    super('We could not find a team with that code. Check it with your team leader.');
    this.name = 'JoinCodeNotFoundError';
  }
}

export const TIME_ZONES = [
  'Asia/Kuala_Lumpur',
  'Asia/Singapore',
  'Asia/Jakarta',
  'Asia/Makassar',
  'Asia/Brunei',
  'Asia/Bangkok',
  'Asia/Ho_Chi_Minh',
  'Asia/Manila',
  'Asia/Hong_Kong',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Europe/London',
  'Australia/Sydney',
] as const;

export const CURRENCIES = ['MYR', 'SGD', 'IDR', 'BND', 'THB', 'VND', 'PHP', 'USD', 'EUR', 'GBP', 'AUD'] as const;

export const WEEKDAYS = [
  { day: 1, short: 'Mon', long: 'Monday' },
  { day: 2, short: 'Tue', long: 'Tuesday' },
  { day: 3, short: 'Wed', long: 'Wednesday' },
  { day: 4, short: 'Thu', long: 'Thursday' },
  { day: 5, short: 'Fri', long: 'Friday' },
  { day: 6, short: 'Sat', long: 'Saturday' },
  { day: 7, short: 'Sun', long: 'Sunday' },
] as const;

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function normalizeTime(value: string): string {
  const match = value.trim().match(/^(\d{1,2})[:.]?(\d{2})$/);
  if (!match) return value.trim();
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

export function validateTime(value: string): string | null {
  if (value.trim().length === 0) return 'Enter a time.';
  if (!TIME_PATTERN.test(normalizeTime(value))) return 'Use 24-hour time, like 09:00 or 18:30.';
  return null;
}

export type WorkingHoursErrors = Partial<Record<'start' | 'end' | 'days', string>>;

export function validateWorkingHours(hours: { start: string; end: string; days: number[] }): WorkingHoursErrors {
  const errors: WorkingHoursErrors = {};
  const start = validateTime(hours.start);
  const end = validateTime(hours.end);
  if (start) errors.start = start;
  if (end) errors.end = end;
  if (!start && !end && normalizeTime(hours.end) <= normalizeTime(hours.start)) {
    errors.end = 'End time must be after the start time.';
  }
  if (hours.days.length === 0) errors.days = 'Pick at least one working day.';
  return errors;
}

export function toggleDay(days: number[], day: number): number[] {
  return days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b);
}

export function formatDays(days: number[]): string {
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 0) return 'No days';
  if (sorted.length === 7) return 'Every day';
  const consecutive = sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1);
  const name = (d: number) => WEEKDAYS.find((w) => w.day === d)?.short ?? '';
  if (consecutive && sorted.length > 2) return `${name(sorted[0])} to ${name(sorted[sorted.length - 1])}`;
  return sorted.map(name).join(', ');
}

export function canChangeRole(actor: Permission | null | undefined, target: Permission, isSelf: boolean): boolean {
  return actor === 'owner' && !isSelf && target !== 'owner';
}

export function canRemoveMember(actor: Permission | null | undefined, target: Permission, isSelf: boolean): boolean {
  if (isSelf || target === 'owner') return false;
  if (actor === 'owner') return true;
  return actor === 'manager' && target === 'member';
}

export function canEditOrganisation(permission: Permission | null | undefined): boolean {
  return permission === 'owner';
}

export function formatTime12(value: string): string {
  const match = value.match(/^(\d{2}):(\d{2})$/);
  if (!match) return value;
  const hours = Number(match[1]);
  const suffix = hours < 12 ? 'AM' : 'PM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${match[2]} ${suffix}`;
}

export function timeOptions(stepMinutes = 30, current?: string): { value: string; label: string }[] {
  const values: string[] = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += stepMinutes) {
    values.push(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`);
  }
  if (current && TIME_PATTERN.test(current) && !values.includes(current)) {
    values.push(current);
    values.sort();
  }
  return values.map((value) => ({ value, label: formatTime12(value) }));
}
