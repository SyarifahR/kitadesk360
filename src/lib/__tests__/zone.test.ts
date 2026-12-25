import { TZDate } from '@date-fns/tz';
import { addDays, format } from 'date-fns';

import { dayKeyIn, dayStartIn, formatIn, weekdayIn, type ZonePattern } from '../zone';

const PATTERNS: ZonePattern[] = [
  'h:mm a',
  'HH:mm',
  'yyyy-MM-dd',
  'd MMM',
  'd MMM h:mm a',
  'EEE d MMM',
  'EEE d MMM yyyy',
  'EEE d MMM, h:mm a',
];
const ZONES = ['Asia/Kuala_Lumpur', 'Asia/Kolkata', 'Asia/Kathmandu', 'Europe/London', 'America/New_York', 'Australia/Lord_Howe'];
const START = Date.UTC(2026, 0, 1, 0, 7);
const STEP = 11 * 60 * 60 * 1000 + 13 * 60 * 1000;
const TIMES = Array.from({ length: 900 }, (_, i) => START + i * STEP);

describe.each(ZONES)('times in %s', (zone) => {
  it('match the date library in every pattern, through clock changes', () => {
    for (const ms of TIMES) {
      const slow = new TZDate(ms, zone);
      for (const pattern of PATTERNS) expect(formatIn(ms, zone, pattern)).toBe(format(slow, pattern));
      expect(weekdayIn(ms, zone)).toBe(slow.getDay());
    }
  });

  it('give the same days and midnights', () => {
    for (const ms of TIMES) {
      const slow = new TZDate(ms, zone);
      for (const days of [0, 1, -1, 7]) {
        const day = addDays(new TZDate(slow.getFullYear(), slow.getMonth(), slow.getDate(), 0, 0, 0, zone), days);
        expect(dayKeyIn(ms, zone, days)).toBe(format(day, 'yyyy-MM-dd'));
        expect(dayStartIn(ms, zone, days)).toBe(day.getTime());
      }
    }
  });
});

it('shows midnight and noon as 12', () => {
  expect(formatIn(Date.UTC(2026, 5, 1, 16, 0), 'Asia/Kuala_Lumpur', 'h:mm a')).toBe('12:00 AM');
  expect(formatIn(Date.UTC(2026, 5, 1, 4, 5), 'Asia/Kuala_Lumpur', 'h:mm a')).toBe('12:05 PM');
});
