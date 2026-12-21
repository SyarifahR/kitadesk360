import { clockTime, joinTime, splitTime } from '../clock';

describe('exact times', () => {
  it('turns typed hours and minutes into a time', () => {
    expect(joinTime('10', '10', 'AM')).toBe('10:10');
    expect(joinTime('12', '05', 'AM')).toBe('00:05');
    expect(joinTime('12', '05', 'PM')).toBe('12:05');
    expect(joinTime('2', '7', 'PM')).toBe('14:07');
    expect(joinTime('9', '', 'AM')).toBe('09:00');
  });

  it('understands 24-hour typing and refuses impossible times', () => {
    expect(joinTime('14', '35', 'AM')).toBe('14:35');
    expect(joinTime('0', '20', 'PM')).toBe('00:20');
    expect(joinTime('24', '00', 'AM')).toBeNull();
    expect(joinTime('9', '60', 'AM')).toBeNull();
    expect(joinTime('', '10', 'AM')).toBeNull();
  });

  it('splits a time for editing and keeps minutes inside the day', () => {
    expect(splitTime('00:05')).toEqual({ hour: '12', minute: '05', period: 'AM' });
    expect(splitTime('15:40')).toEqual({ hour: '3', minute: '40', period: 'PM' });
    expect(clockTime(610)).toBe('10:10');
    expect(clockTime(2000)).toBe('23:59');
  });
});
