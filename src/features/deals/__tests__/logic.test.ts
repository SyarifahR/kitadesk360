import { seesAllSales } from '@/features/sales/visibility';

import { dealDate } from '../format';
import {
  canChangeDeal,
  closedAtFor,
  closedIn,
  commissionOn,
  conversion,
  dealToDraft,
  draftToDeal,
  isLate,
  newDeal,
  parseRate,
  resultOf,
  resultsByPerson,
  toColumns,
  validateDeal,
  type Deal,
} from '../logic';
import { parseDeal } from '../model';

const KL = 'Asia/Kuala_Lumpur';
const TODAY = '2026-12-24';
const at = (iso: string) => Date.parse(iso);

const deal = (id: string, extra: Partial<Deal> = {}): Deal => ({
  id,
  name: id,
  clientId: null,
  clientName: null,
  value: 100000,
  stage: 'lead',
  expectedOn: null,
  ownerUid: 'u1',
  notes: '',
  closedAt: null,
  createdBy: 'u1',
  createdAt: 1,
  ...extra,
});

describe('deal form', () => {
  it('needs a name, an amount and a closing date that is not in the future', () => {
    expect(validateDeal(newDeal('u1', TODAY), TODAY)).toMatchObject({ name: expect.any(String), value: expect.any(String) });
    const good = { ...newDeal('u1', TODAY), name: 'Chairs', value: '1,250.50' };
    expect(validateDeal(good, TODAY)).toEqual({});
    expect(validateDeal({ ...good, stage: 'won', closedOn: '2026-12-25' }, TODAY).closedOn).toBeDefined();
    expect(validateDeal({ ...good, ownerUid: '' }, TODAY).ownerUid).toBeDefined();
  });

  it('round-trips a saved deal', () => {
    const saved = deal('a', { stage: 'won', closedAt: at('2026-12-10T09:30:00+08:00'), value: 125050, clientId: 'c1', clientName: 'Ali' });
    expect(draftToDeal(dealToDraft(saved, TODAY, KL), TODAY, KL, saved)).toEqual({
      name: 'a',
      clientId: 'c1',
      clientName: 'Ali',
      value: 125050,
      stage: 'won',
      expectedOn: null,
      ownerUid: 'u1',
      notes: '',
      closedAt: saved.closedAt,
    });
  });

  it('works out when a deal closed', () => {
    expect(closedAtFor('proposal', TODAY, TODAY, KL, 5)).toBeNull();
    expect(closedAtFor('won', TODAY, TODAY, KL, null)).toBe('now');
    expect(closedAtFor('lost', '2026-12-01', TODAY, KL, null)).toBe(at('2026-12-01T12:00:00+08:00'));
  });

  it('reads saved deals and skips broken ones', () => {
    expect(parseDeal('d', { name: 'A', ownerUid: 'u1', stage: 'lead', value: 5 })).toMatchObject({ id: 'd', value: 5, clientId: null });
    expect(parseDeal('d', { name: 'A', ownerUid: 'u1', stage: 'maybe' })).toBeNull();
    expect(parseDeal('d', undefined)).toBeNull();
  });
});

describe('who can do what', () => {
  it('lets the PIC, Leaders and the Owner change a deal', () => {
    expect(canChangeDeal(deal('a'), 'u1', 'member')).toBe(true);
    expect(canChangeDeal(deal('a'), 'u2', 'member')).toBe(false);
    expect(canChangeDeal(deal('a'), 'u2', 'manager')).toBe(true);
  });

  it('follows the Owner’s choice of who sees sales numbers', () => {
    expect(seesAllSales({ salesVisibility: 'team' }, 'member')).toBe(true);
    expect(seesAllSales({ salesVisibility: 'leaders' }, 'member')).toBe(false);
    expect(seesAllSales({ salesVisibility: 'leaders' }, 'manager')).toBe(true);
    expect(seesAllSales({ salesVisibility: 'leaders' }, 'owner')).toBe(true);
  });
});

describe('board', () => {
  it('sorts open deals by date, then amount, and closed ones by newest', () => {
    const columns = toColumns([
      deal('later', { expectedOn: '2027-01-10' }),
      deal('none'),
      deal('big', { expectedOn: '2026-12-30', value: 900 }),
      deal('small', { expectedOn: '2026-12-30', value: 100 }),
      deal('old', { stage: 'won', closedAt: 1 }),
      deal('new', { stage: 'won', closedAt: 2 }),
    ]);
    expect(columns.map((c) => c.stage)).toEqual(['lead', 'contacted', 'proposal', 'negotiation', 'won', 'lost']);
    expect(columns[0].deals.map((d) => d.id)).toEqual(['big', 'small', 'later', 'none']);
    expect(columns[4].deals.map((d) => d.id)).toEqual(['new', 'old']);
    expect(columns[4].total).toBe(200000);
  });

  it('marks open deals whose date has passed', () => {
    expect(isLate(deal('a', { expectedOn: '2026-12-23' }), TODAY)).toBe(true);
    expect(isLate(deal('a', { expectedOn: TODAY }), TODAY)).toBe(false);
    expect(isLate(deal('a', { expectedOn: '2026-12-01', stage: 'won' }), TODAY)).toBe(false);
    expect(dealDate(deal('a', { expectedOn: '2026-12-30' }), KL)).toBe('Expected 30 Dec 2026');
    expect(dealDate(deal('a', { stage: 'lost', closedAt: at('2026-12-01T12:00:00+08:00') }), KL)).toBe('Lost 1 Dec 2026');
  });
});

describe('revenue and commission', () => {
  const closed = [
    deal('a', { stage: 'won', value: 300, closedAt: at('2026-12-31T23:00:00+08:00') }),
    deal('b', { stage: 'won', value: 500, ownerUid: 'u2', closedAt: at('2026-12-01T00:00:00+08:00') }),
    deal('c', { stage: 'lost', value: 900, closedAt: at('2026-12-05T00:00:00+08:00') }),
    deal('d', { stage: 'won', value: 700, closedAt: at('2026-11-30T23:59:00+08:00') }),
  ];

  it('counts only deals closed in the month', () => {
    const month = closedIn(closed, '2026-12', KL);
    expect(month.map((d) => d.id)).toEqual(['a', 'b', 'c']);
    expect(resultOf(month)).toEqual({ won: 800, wonCount: 2, lostCount: 1 });
    expect(resultsByPerson(month).map((r) => [r.uid, r.won])).toEqual([
      ['u2', 500],
      ['u1', 300],
    ]);
  });

  it('calculates conversion and commission', () => {
    expect(conversion({ wonCount: 2, lostCount: 1 })).toBe(67);
    expect(conversion({ wonCount: 0, lostCount: 0 })).toBeNull();
    expect(commissionOn(820000, 2.5)).toBe(20500);
    expect(parseRate('2.5%')).toBe(2.5);
    expect(parseRate('')).toBe(0);
    for (const wrong of ['101', '-1', 'abc', '2.555']) expect(parseRate(wrong)).toBeNull();
  });
});
