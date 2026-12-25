import {
  applyReceipt,
  canDecide,
  canEditClaim,
  claimLine,
  claimsByPerson,
  claimToDraft,
  draftToClaim,
  inMonth,
  newClaim,
  newestFirst,
  receiptMessage,
  totalsOf,
  validateClaim,
  type Claim,
} from '../logic';
import { parseClaim } from '../model';

const TODAY = '2026-12-25';
const claim = (patch: Partial<Claim> = {}): Claim => ({
  id: 'c1',
  uid: 'me',
  category: 'petrol',
  amount: 7000,
  day: '2026-12-21',
  clientId: null,
  clientName: null,
  notes: '',
  status: 'submitted',
  decidedBy: null,
  decidedAt: null,
  reason: null,
  createdAt: 1,
  ...patch,
});

describe('claim form', () => {
  it('needs a kind, an amount and a date that is not in the future', () => {
    expect(Object.keys(validateClaim({ ...newClaim(TODAY), day: '2026-12-26' }, TODAY))).toEqual(['category', 'amount', 'day']);
    expect(validateClaim({ ...newClaim(TODAY), category: 'toll', amount: '0' }, TODAY).amount).toBeTruthy();
    expect(validateClaim({ ...newClaim(TODAY), category: 'toll', amount: '100000001' }, TODAY).amount).toBeTruthy();
    expect(validateClaim({ ...newClaim(TODAY), category: 'toll', amount: '4.50' }, TODAY)).toEqual({});
  });

  it('asks what “Other” was for', () => {
    const draft = { ...newClaim(TODAY), category: 'other' as const, amount: '10' };
    expect(validateClaim(draft, TODAY).notes).toBeTruthy();
    expect(validateClaim({ ...draft, notes: 'Printing' }, TODAY)).toEqual({});
  });

  it('keeps the same values when a claim is opened and saved', () => {
    const { category, amount, day, clientId, clientName, notes } = claim({ amount: 4560, clientId: 'x', clientName: 'Dr Melati', notes: 'Site visit' });
    expect(draftToClaim(claimToDraft(claim({ amount: 4560, clientId: 'x', clientName: 'Dr Melati', notes: 'Site visit' })))).toEqual({ category, amount, day, clientId, clientName, notes });
  });
});

describe('filling in from a receipt', () => {
  const facts = { amount: 7000, day: '2026-12-21', category: 'petrol', shop: 'Petronas' } as const;

  it('fills an empty form and names what it found', () => {
    const { patch, found } = applyReceipt(newClaim(TODAY), facts, TODAY);
    expect(patch).toEqual({ amount: '70', day: '2026-12-21', category: 'petrol', notes: 'Petronas' });
    expect(receiptMessage(found)).toBe('Filled in the amount, date, category and shop name from the receipt. Please check before you send.');
  });

  it('keeps the category and notes I already chose, and ignores a future date', () => {
    const draft = { ...newClaim(TODAY), category: 'other' as const, notes: 'Mine' };
    expect(applyReceipt(draft, { ...facts, day: '2027-01-02' }, TODAY).patch).toEqual({ amount: '70' });
  });

  it('says when the amount or everything is unclear', () => {
    expect(receiptMessage(['date'])).toContain('type it in');
    expect(receiptMessage([])).toContain('Nothing could be read');
  });
});

describe('who may do what', () => {
  it('lets me change my claim until it is approved', () => {
    expect(canEditClaim(claim(), 'me')).toBe(true);
    expect(canEditClaim(claim({ status: 'rejected' }), 'me')).toBe(true);
    expect(canEditClaim(claim({ status: 'approved' }), 'me')).toBe(false);
    expect(canEditClaim(claim(), 'other')).toBe(false);
  });

  it('lets Leaders decide for others, and the Owner for everyone', () => {
    expect(canDecide(claim(), 'boss', 'manager')).toBe(true);
    expect(canDecide(claim(), 'me', 'manager')).toBe(false);
    expect(canDecide(claim(), 'me', 'owner')).toBe(true);
    expect(canDecide(claim(), 'other', 'member')).toBe(false);
  });
});

describe('totals', () => {
  const list = [
    claim({ id: 'a', amount: 100 }),
    claim({ id: 'b', amount: 200, status: 'approved', day: '2026-12-24' }),
    claim({ id: 'c', amount: 400, status: 'approved', uid: 'other' }),
    claim({ id: 'd', amount: 800, status: 'rejected', day: '2026-11-30' }),
  ];

  it('adds up by status, month and person', () => {
    expect(totalsOf(list)).toEqual({ submitted: 100, approved: 600, rejected: 800 });
    expect(inMonth(list, '2026-12').map((c) => c.id)).toEqual(['a', 'b', 'c']);
    expect(claimsByPerson(list).map((p) => [p.uid, p.totals.approved, p.claims.length])).toEqual([['other', 400, 1], ['me', 200, 3]]);
    expect(newestFirst(list).map((c) => c.id)).toEqual(['b', 'a', 'c', 'd']);
  });

  it('describes a claim in one line', () => {
    expect(claimLine(claim({ amount: 4560 }), 'MYR')).toBe('Petrol, RM 45.60, 21 Dec 2026');
  });
});

describe('saved claims', () => {
  it('are read safely', () => {
    const { id, ...data } = claim();
    expect(parseClaim(id, { ...data, createdAt: { toMillis: () => 1 } })).toEqual(claim());
    expect(parseClaim('x', { ...data, category: 'new kind' })?.category).toBe('other');
    expect(parseClaim('x', { ...data, status: 'maybe' })).toBeNull();
    expect(parseClaim('x', undefined)).toBeNull();
  });
});
