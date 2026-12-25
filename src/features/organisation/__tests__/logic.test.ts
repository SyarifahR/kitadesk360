import {
  canApproveRequests,
  canChangeRole,
  canEditOrganisation,
  canRemoveMember,
  CURRENCIES,
  formatDays,
  formatTime12,
  normalizeTime,
  TIME_ZONES,
  timeOptions,
  toggleDay,
  validateTime,
  validateWorkingHours,
  canChangeJoinCode,
  canSeeJoinCode,
  formatTimeZone,
  generateJoinCode,
  JOIN_CODE_ALPHABET,
  JOIN_CODE_PATTERN,
  normalizeJoinCode,
  normalizeOrgName,
  permissionLabel,
  sortMembers,
  validateJoinCode,
  validateOrgName,
} from '../logic';
import { parseJoinRequest, parseMember, parseOrganisation } from '../model';

function bytesFrom(values: number[]) {
  let index = 0;
  return (count: number) => {
    const out = new Uint8Array(count);
    for (let i = 0; i < count; i += 1) {
      out[i] = values[index % values.length];
      index += 1;
    }
    return out;
  };
}

describe('generateJoinCode', () => {
  it('builds a KD- code from the safe alphabet', () => {
    expect(generateJoinCode(bytesFrom([0, 1, 2, 3, 4, 5]))).toBe('KD-234567');
  });

  it('skips biased bytes instead of wrapping them', () => {
    const code = generateJoinCode(bytesFrom([255, 254, 248, 30, 30, 30, 30, 30, 30]));
    expect(code).toBe('KD-ZZZZZZ');
  });

  it('always matches the pattern with random bytes', () => {
    const random = (count: number) => Uint8Array.from({ length: count }, () => Math.floor(Math.random() * 256));
    for (let i = 0; i < 200; i += 1) {
      expect(generateJoinCode(random)).toMatch(JOIN_CODE_PATTERN);
    }
  });

  it('leaves out characters that are easy to confuse', () => {
    for (const ch of ['0', 'O', '1', 'I', 'L']) {
      expect(JOIN_CODE_ALPHABET).not.toContain(ch);
    }
  });
});

describe('join code input', () => {
  it.each([
    ['kd-7f3k9q', 'KD-7F3K9Q'],
    [' KD 7F3 K9Q ', 'KD-7F3K9Q'],
    ['7f3k9q', 'KD-7F3K9Q'],
    ['KD7F3K9Q', 'KD-7F3K9Q'],
  ])('normalizes %p', (input, expected) => {
    expect(normalizeJoinCode(input)).toBe(expected);
  });

  it('validates codes', () => {
    expect(validateJoinCode('')).toBe('Enter the join code from your team leader.');
    expect(validateJoinCode('KD-12')).toMatch(/look like/);
    expect(validateJoinCode('KD-0OOOOO')).toMatch(/look like/);
    expect(validateJoinCode('kd-7f3k9q')).toBeNull();
  });
});

describe('organisation name', () => {
  it('trims and collapses spaces', () => {
    expect(normalizeOrgName('  Acme   Sales  ')).toBe('Acme Sales');
  });

  it('validates length', () => {
    expect(validateOrgName(' ')).toBe('Enter a name for your organisation.');
    expect(validateOrgName('A')).toBe('Use at least 2 characters.');
    expect(validateOrgName('x'.repeat(61))).toBe('Use 60 characters or fewer.');
    expect(validateOrgName('Acme Sales')).toBeNull();
  });
});

describe('permissions', () => {
  it('labels permissions', () => {
    expect(permissionLabel('owner')).toBe('Owner');
    expect(permissionLabel('manager')).toBe('Leader');
    expect(permissionLabel('member')).toBe('Member');
  });

  it('lets owners and managers approve and see the code, and only owners change it', () => {
    expect(canApproveRequests('owner')).toBe(true);
    expect(canApproveRequests('manager')).toBe(true);
    expect(canApproveRequests('member')).toBe(false);
    expect(canApproveRequests(null)).toBe(false);
    expect(canSeeJoinCode('manager')).toBe(true);
    expect(canSeeJoinCode('member')).toBe(false);
    expect(canChangeJoinCode('owner')).toBe(true);
    expect(canChangeJoinCode('manager')).toBe(false);
  });

  it('sorts owner, managers, then members by name', () => {
    const sorted = sortMembers([
      { fullName: 'zara', permission: 'member' as const },
      { fullName: 'Ali', permission: 'member' as const },
      { fullName: 'Mei', permission: 'manager' as const },
      { fullName: 'Hana', permission: 'owner' as const },
    ]);
    expect(sorted.map((m) => m.fullName)).toEqual(['Hana', 'Mei', 'Ali', 'zara']);
  });

  it('formats time zones for people', () => {
    expect(formatTimeZone('Asia/Kuala_Lumpur')).toBe('Asia/Kuala Lumpur');
  });
});

describe('parsers', () => {
  const person = { fullName: 'Aina Rahman', username: 'aina', jobTitle: 'Sales Executive', jobTitleOther: null };

  it('parses an organisation with defaults', () => {
    expect(parseOrganisation('o1', { name: 'Acme', ownerUid: 'u1', joinCode: 'KD-234567' })).toEqual({
      id: 'o1',
      name: 'Acme',
      ownerUid: 'u1',
      joinCode: 'KD-234567',
      timeZone: 'Asia/Kuala_Lumpur',
      currency: 'MYR',
      workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
      salesVisibility: 'team',
      commissionRate: 0,
      leaderboard: false,
    });
    expect(parseOrganisation('o1', { name: 'Acme' })).toBeNull();
    expect(parseOrganisation('o1', undefined)).toBeNull();
  });

  it('parses members and rejects unknown permissions', () => {
    expect(parseMember('u2', { ...person, permission: 'manager' })).toEqual({
      uid: 'u2',
      ...person,
      permission: 'manager',
      photo: null,
      joinedAt: null,
    });
    expect(parseMember('u2', { ...person, permission: 'member', joinedAt: { toMillis: () => 5 } })?.joinedAt).toBe(5);
    expect(parseMember('u2', { ...person, permission: 'member', photo: 'data:image/jpeg;base64,QUJD' })?.photo).toBe(
      'data:image/jpeg;base64,QUJD',
    );
    expect(parseMember('u2', { ...person, permission: 'admin' })).toBeNull();
    expect(parseMember('u2', { ...person, jobTitle: 'Boss', permission: 'member' })).toBeNull();
  });

  it('parses join requests', () => {
    expect(parseJoinRequest('u3', { ...person, orgName: 'Acme', status: 'pending' })).toEqual({
      uid: 'u3',
      ...person,
      orgName: 'Acme',
      status: 'pending',
    });
    expect(parseJoinRequest('u3', { ...person, status: 'maybe' })).toBeNull();
  });
});

describe('organisation settings', () => {
  it('normalizes and validates times', () => {
    expect(normalizeTime('9:00')).toBe('09:00');
    expect(normalizeTime('0930')).toBe('09:30');
    expect(normalizeTime('18.30')).toBe('18:30');
    expect(validateTime('')).toBe('Enter a time.');
    expect(validateTime('25:00')).toMatch(/24-hour/);
    expect(validateTime('9:00')).toBeNull();
  });

  it('checks working hours', () => {
    expect(validateWorkingHours({ start: '09:00', end: '18:00', days: [1] })).toEqual({});
    expect(validateWorkingHours({ start: '18:00', end: '09:00', days: [1] }).end).toBe(
      'End time must be after the start time.',
    );
    expect(validateWorkingHours({ start: 'x', end: '09:00', days: [] })).toEqual({
      start: 'Use 24-hour time, like 09:00 or 18:30.',
      days: 'Pick at least one working day.',
    });
  });

  it('toggles and describes working days', () => {
    expect(toggleDay([1, 2], 2)).toEqual([1]);
    expect(toggleDay([3, 1], 2)).toEqual([1, 2, 3]);
    expect(formatDays([1, 2, 3, 4, 5])).toBe('Mon to Fri');
    expect(formatDays([6, 1])).toBe('Mon, Sat');
    expect(formatDays([1, 2, 3, 4, 5, 6, 7])).toBe('Every day');
    expect(formatDays([])).toBe('No days');
  });

  it('only lets the Owner change roles, and never their own', () => {
    expect(canChangeRole('owner', 'member', false)).toBe(true);
    expect(canChangeRole('owner', 'manager', false)).toBe(true);
    expect(canChangeRole('owner', 'owner', true)).toBe(false);
    expect(canChangeRole('manager', 'member', false)).toBe(false);
  });

  it('lets Owners remove anyone else and Managers remove Members only', () => {
    expect(canRemoveMember('owner', 'manager', false)).toBe(true);
    expect(canRemoveMember('owner', 'owner', true)).toBe(false);
    expect(canRemoveMember('manager', 'member', false)).toBe(true);
    expect(canRemoveMember('manager', 'manager', false)).toBe(false);
    expect(canRemoveMember('manager', 'manager', true)).toBe(false);
    expect(canRemoveMember('member', 'member', false)).toBe(false);
  });

  it('only lets the Owner edit organisation settings', () => {
    expect(canEditOrganisation('owner')).toBe(true);
    expect(canEditOrganisation('manager')).toBe(false);
  });

  it('offers the default time zone and currency first', () => {
    expect(TIME_ZONES[0]).toBe('Asia/Kuala_Lumpur');
    expect(CURRENCIES[0]).toBe('MYR');
  });
});

describe('time picker options', () => {
  it('shows times in 12-hour form', () => {
    expect(formatTime12('00:00')).toBe('12:00 AM');
    expect(formatTime12('09:30')).toBe('9:30 AM');
    expect(formatTime12('12:00')).toBe('12:00 PM');
    expect(formatTime12('18:00')).toBe('6:00 PM');
  });

  it('lists every half hour of the day', () => {
    const options = timeOptions();
    expect(options).toHaveLength(48);
    expect(options[0]).toEqual({ value: '00:00', label: '12:00 AM' });
    expect(options[19]).toEqual({ value: '09:30', label: '9:30 AM' });
    expect(options[47].value).toBe('23:30');
  });

  it('keeps a saved time that is not on the half hour', () => {
    const options = timeOptions(30, '08:45');
    expect(options).toHaveLength(49);
    expect(options[18]).toEqual({ value: '08:45', label: '8:45 AM' });
  });
});
