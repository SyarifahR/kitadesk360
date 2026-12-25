import { currencySymbol, formatMoney, moneyText, parseMoney } from '../money';
import { monthLabel, monthOf, monthRange, shiftMonth } from '../month';
import { boardColumnAt, edgeSpeed } from '../dragMath';

const KL = 'Asia/Kuala_Lumpur';

describe('money', () => {
  it('reads what people type, in sen', () => {
    expect(parseMoney('12500')).toBe(1250000);
    expect(parseMoney('RM 12,500.50')).toBe(1250050);
    expect(parseMoney('0.1')).toBe(10);
    expect(parseMoney('.5')).toBe(50);
    expect(parseMoney('19.99')).toBe(1999);
    for (const wrong of ['', 'abc', '-5', '1.234', '1.2.3', '99999999999999']) expect(parseMoney(wrong)).toBeNull();
  });

  it('reads a comma before the sen as a decimal comma, never as thousands', () => {
    expect(parseMoney('45,60')).toBe(4560);
    expect(parseMoney('RM 1234,5')).toBe(123450);
    expect(parseMoney('1,234')).toBe(123400);
    expect(parseMoney('1,234,567.05')).toBe(123456705);
    for (const unclear of ['12,34,567', '1.234,50', '1,2345', '45,', '1,23.40']) expect(parseMoney(unclear)).toBeNull();
  });

  it('shows amounts with commas, and sen only when there are any', () => {
    expect(formatMoney(1250000, 'MYR')).toBe('RM 12,500');
    expect(formatMoney(123456705, 'MYR')).toBe('RM 1,234,567.05');
    expect(formatMoney(0, 'EUR')).toBe('EUR 0');
    expect(currencySymbol('MYR')).toBe('RM');
    expect(parseMoney(moneyText(980050))).toBe(980050);
  });
});

describe('months', () => {
  it('uses the organisation’s time zone', () => {
    expect(monthOf(Date.parse('2026-12-31T17:00:00Z'), KL)).toBe('2027-01');
    expect(monthRange('2026-12', KL)).toEqual({ start: Date.parse('2026-12-01T00:00:00+08:00'), end: Date.parse('2027-01-01T00:00:00+08:00') });
  });

  it('moves across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(monthLabel('2026-12')).toBe('December 2026');
  });
});

describe('board dragging', () => {
  it('finds the column under the pointer, also after scrolling', () => {
    expect(boardColumnAt(10, 0, 240, 6)).toBe(0);
    expect(boardColumnAt(250, 0, 240, 6)).toBe(1);
    expect(boardColumnAt(10, 480, 240, 6)).toBe(2);
    expect(boardColumnAt(-50, 0, 240, 6)).toBe(0);
    expect(boardColumnAt(9999, 0, 240, 6)).toBe(5);
    expect(boardColumnAt(10, 0, 0, 6)).toBe(-1);
  });

  it('scrolls only near the edges, faster further out', () => {
    expect(edgeSpeed(180, 360)).toBe(0);
    expect(edgeSpeed(0, 360)).toBe(-12);
    expect(edgeSpeed(336, 360)).toBe(6);
    expect(edgeSpeed(500, 360)).toBe(12);
    expect(edgeSpeed(10, 0)).toBe(0);
  });
});
