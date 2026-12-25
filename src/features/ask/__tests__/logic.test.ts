import type { Deal } from '@/features/deals/logic';
import type { Item } from '@/features/items/logic';
import { NO_NUMBERS, scoreOf, type Numbers } from '@/features/kpi/logic';
import type { Member } from '@/features/organisation/model';

import { answerDeals, answerItems, answerMonth, isOpenStage, isQuestion, listNames, monthOptions, questionIcons, questionLabels, QUESTIONS, questionSource } from '../logic';

const KL = 'Asia/Kuala_Lumpur';
const kl = (date: string, time: string) => Date.parse(`${date}T${time}:00+08:00`);
const NOW = kl('2026-12-23', '12:00');

const person = (uid: string, fullName: string): Member => ({ uid, fullName, username: uid, jobTitle: 'Sales Executive', jobTitleOther: null, permission: 'member', photo: null });
const members = [person('me', 'Aina Rahman'), person('ben', 'Ben Lim'), person('cik', 'Cik Tan')];

function item(id: string, startAt: number, patch: Partial<Item> = {}): Item {
  const uid = patch.picUid ?? 'me';
  return {
    id,
    type: 'meeting',
    title: id,
    notes: '',
    priority: 'medium',
    status: 'todo',
    startAt,
    endAt: startAt + 3_600_000,
    picUid: uid,
    assigneeUids: [uid],
    visibility: 'team',
    viewerUids: [uid],
    declinedUids: [],
    acceptedUids: [uid],
    doneUids: [],
    rankBy: {},
    createdBy: uid,
    clientId: null,
    clientName: null,
    clientPhone: null,
    location: null,
    sortOrder: 0,
    demo: false,
    legacy: false,
    schemaVersion: 4,
    ...patch,
  };
}

const items = [
  item('Review', kl('2026-12-23', '16:00')),
  item('Quote', kl('2026-12-21', '10:00'), { type: 'task' }),
  item('Visit', kl('2026-12-24', '10:00'), { picUid: 'ben', type: 'appointment', clientName: 'Hijau Cafe' }),
  item('Call', kl('2026-12-22', '10:00'), { picUid: 'ben' }),
  item('Finished', kl('2026-12-23', '09:00'), { status: 'done' }),
  item('Request', kl('2027-01-20', '09:00'), { picUid: 'ben', acceptedUids: [] }),
];
const askItems = (question: Parameters<typeof answerItems>[0], who: string | null = null, list = items) =>
  answerItems(question, { items: list, members, myUid: 'me', person: who, now: NOW, timeZone: KL });

let next = 0;
const deal = (ownerUid: string, value: number, patch: Partial<Deal> = {}): Deal => ({
  id: `d${(next += 1)}`,
  name: `Deal ${next}`,
  clientId: null,
  clientName: 'Hijau Cafe',
  value,
  stage: 'proposal',
  expectedOn: '2026-12-30',
  ownerUid,
  notes: '',
  closedAt: null,
  createdBy: ownerUid,
  createdAt: NOW,
  ...patch,
});
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

describe('questions', () => {
  it('has a label, an icon and a source for each', () => {
    for (const q of QUESTIONS) {
      expect(questionLabels[q]).toMatch(/\?$/);
      expect(questionIcons[q]).toBeTruthy();
      expect(['items', 'month', 'deals']).toContain(questionSource[q]);
    }
    expect(isQuestion('late')).toBe(true);
    expect(isQuestion('toString')).toBe(false);
    expect(isQuestion(undefined)).toBe(false);
  });

  it('offers this month and the five before it', () => {
    const months = monthOptions('2026-02');
    expect(months.map((m) => m.value)).toEqual(['2026-02', '2026-01', '2025-12', '2025-11', '2025-10', '2025-09']);
  });

  it('joins names', () => {
    expect(listNames([])).toBe('');
    expect(listNames(['A'])).toBe('A');
    expect(listNames(['A', 'B', 'C'])).toBe('A, B and C');
    expect(listNames(['A', 'B', 'C', 'D', 'E'])).toBe('A, B, C and 2 others');
  });
});

describe('work', () => {
  it('lists what is left today', () => {
    const answer = askItems('today');
    expect(answer.headline).toBe('1 open item today.');
    expect(answer.rows[0]).toMatchObject({ title: 'Review', target: { kind: 'item', id: 'Review' } });
    expect(askItems('today', 'ben').headline).toBe('Nothing left for today for Ben Lim.');
  });

  it('lists overdue items, oldest first, for everyone or one person', () => {
    const all = askItems('overdue');
    expect(all.headline).toBe('2 items are overdue.');
    expect(all.rows.map((r) => r.title)).toEqual(['Quote', 'Call']);
    expect(all.rows[0]).toMatchObject({ alert: true, chip: { label: 'Overdue' } });
    expect(askItems('overdue', 'me').headline).toBe('1 item is overdue for you.');
    expect(askItems('overdue', 'cik').headline).toBe('Nothing is overdue for Cik Tan.');
  });

  it('leaves out work the person has not accepted yet, like My Day', () => {
    const asked = { ...items[0], id: 'asked', title: 'Asked', startAt: kl('2026-12-01', '09:00'), endAt: null, picUid: 'cik', assigneeUids: ['cik'], acceptedUids: [] };
    const input = { items: [asked], members, myUid: 'me', person: 'cik', now: NOW, timeZone: KL };
    expect(answerItems('overdue', input).rows).toEqual([]);
    expect(answerItems('busy', input).rows).toHaveLength(1);
    expect(answerItems('overdue', { ...input, person: null }).rows).toHaveLength(1);
  });

  it('lists meetings and appointments of the next 7 days, never tasks', () => {
    const answer = askItems('meetings');
    expect(answer.headline).toBe('2 appointments and meetings in the next 7 days.');
    expect(answer.rows[1].detail).toBe('Tomorrow, 10:00 AM – 11:00 AM · Ben Lim · Hijau Cafe');
    expect(askItems('meetings', 'cik').headline).toBe('No appointments or meetings in the next 7 days for Cik Tan.');
  });

  it('ranks people by open work and names a tie', () => {
    const tie = [item('A', NOW), item('B', NOW, { picUid: 'ben' })];
    expect(askItems('busy', null, tie).headline).toBe('You and Ben Lim have the most work, with 1 open item each.');
    const answer = askItems('busy');
    expect(answer.headline).toBe('You and Ben Lim have the most work, with 2 open items each.');
    expect(answer.rows.map((r) => [r.title, r.value])).toEqual([
      ['You', '2 open'],
      ['Ben Lim', '2 open'],
      ['Cik Tan', '0 open'],
    ]);
    expect(answer.rows[1].detail).toBe('1 overdue · 1 to accept');
    expect(askItems('busy', null, []).headline).toBe('Nobody has open work right now.');
  });

  it('counts unaccepted work apart for one person', () => {
    const answer = askItems('busy', 'ben');
    expect(answer.headline).toBe('Ben Lim has 2 open items, 1 overdue, and 1 to accept.');
    expect(answer.rows.find((r) => r.title === 'Request')?.chip?.label).toBe('To accept');
    expect(askItems('busy', 'me').headline).toBe('You have 2 open items, 1 overdue.');
  });

  it('leaves out work a person has ticked as done', () => {
    const shared = item('Shared', kl('2026-12-23', '15:00'), { assigneeUids: ['me', 'ben'], acceptedUids: ['me', 'ben'], doneUids: ['ben'] });
    expect(askItems('today', 'ben', [shared]).rows).toHaveLength(0);
    expect(askItems('today', 'me', [shared]).rows).toHaveLength(1);
  });

  it('names people who left', () => {
    expect(askItems('overdue', null, [item('Old', kl('2026-12-01', '10:00'), { picUid: 'gone' })]).rows[0].detail).toContain('Former team member');
  });
});

describe('KPIs and revenue', () => {
  const targets: Numbers = { ...NO_NUMBERS, revenue: 100_000, leads: 4 };
  const pace = { share: 0.5, when: 'now' as const };
  const kpi = (uid: string, revenue: number, leads: number, aims: Numbers | null = targets, when: 'now' | 'past' = 'now') => ({
    uid,
    overall: scoreOf({ ...NO_NUMBERS, revenue, leads }, aims, { ...pace, when }),
    revenueTarget: aims?.revenue ?? 0,
  });
  const ask = (question: 'behind' | 'won', kpis: ReturnType<typeof kpi>[], who: string | null = null, closed: Deal[] = [], over = false) =>
    answerMonth(question, { members, myUid: 'me', person: who, month: '2026-12', over, currency: 'MYR', closed, kpis });

  it('says who is behind, furthest behind first', () => {
    const answer = ask('behind', [kpi('me', 10_000, 1), kpi('ben', 0, 0), kpi('cik', 100_000, 4)]);
    expect(answer.headline).toBe('Ben Lim and you are behind in December 2026.');
    expect(answer.rows.map((r) => r.key)).toEqual(['ben', 'me']);
    expect(answer.rows[0]).toMatchObject({ value: '0%', target: { kind: 'kpi', uid: 'ben' } });
    expect(ask('behind', [kpi('me', 0, 0)]).headline).toBe('You are behind in December 2026.');
  });

  it('says when nobody is behind or nobody has targets', () => {
    expect(ask('behind', [kpi('me', 100_000, 4), kpi('ben', 0, 0, null)]).headline).toBe('Nobody is behind in December 2026. 1 person has targets.');
    expect(ask('behind', [kpi('me', 0, 0, null)]).headline).toBe('Nobody has targets for December 2026 yet.');
  });

  it('uses the past tense for a month that is over', () => {
    expect(ask('behind', [kpi('me', 0, 0, targets, 'past'), kpi('ben', 50_000, 2, targets, 'past')], null, [], true).headline).toBe('You and Ben Lim fell short in December 2026.');
    expect(ask('behind', [kpi('me', 100_000, 4)], null, [], true).headline).toBe('Nobody fell short in December 2026. 1 person has targets.');
  });

  it('describes one person', () => {
    expect(ask('behind', [kpi('ben', 100_000, 4)], 'ben').headline).toBe('Ben Lim has reached every target in December 2026.');
    expect(ask('behind', [kpi('ben', 60_000, 2)], 'ben').headline).toMatch(/^Ben Lim is on track in December 2026, at \d+% of targets\.$/);
    expect(ask('behind', [kpi('me', 0, 0, targets, 'past')], 'me').headline).toBe('You are short of the targets in December 2026, at 0% of targets.');
    expect(ask('behind', [kpi('me', 0, 0, null)], 'me').headline).toBe('You have no targets for December 2026.');
    expect(ask('behind', [kpi('ben', 0, 0)], 'ben').rows).toHaveLength(2);
  });

  it('adds up won deals against the target', () => {
    const closed = [deal('ben', 80_000, { stage: 'won' }), deal('me', 50_000, { stage: 'won' }), deal('me', 10_000, { stage: 'lost' })];
    const team = ask('won', [kpi('me', 0, 0), kpi('ben', 0, 0)], null, closed);
    expect(plain(team.headline)).toMatch(/1,300(\.00)? won in December 2026, of a .*2,000(\.00)? target\. 1 lost, so 67% of closed deals were won\.$/);
    expect(team.rows.map((r) => [r.title, r.detail])).toEqual([
      ['Ben Lim', '1 deal won'],
      ['You', '1 deal won'],
    ]);
    const mine = ask('won', [kpi('me', 0, 0, null)], 'me', closed);
    expect(plain(mine.headline)).toMatch(/500(\.00)? won in December 2026 by you\. 1 lost/);
    expect(mine.rows.map((r) => r.chip?.label)).toEqual(['Won', 'Lost']);
  });
});

describe('deals', () => {
  const ask = (question: 'deals' | 'late', deals: Deal[], who: string | null = null, stage: Deal['stage'] | null = null) =>
    answerDeals(question, { deals, members, myUid: 'me', person: who, stage, today: '2026-12-23', currency: 'MYR' });

  it('groups open deals by stage', () => {
    const answer = ask('deals', [deal('me', 10_000), deal('ben', 20_000), deal('ben', 5_000, { stage: 'lead' })]);
    expect(plain(answer.headline)).toMatch(/^3 deals in progress, worth .*350(\.00)?\.$/);
    expect(answer.rows.map((r) => [r.title, r.detail])).toEqual([
      ['Lead', '1 deal'],
      ['Proposal', '2 deals'],
    ]);
    expect(ask('deals', [], 'ben').headline).toBe('No deals in progress for Ben Lim.');
  });

  it('lists the deals of one stage', () => {
    const answer = ask('deals', [deal('me', 10_000), deal('ben', 5_000, { stage: 'lead', expectedOn: null })], null, 'lead');
    expect(plain(answer.headline)).toMatch(/^1 deal in Lead, worth .*50(\.00)?\.$/);
    expect(answer.rows).toHaveLength(1);
    expect(answer.rows[0]).toMatchObject({ detail: 'Ben Lim · Hijau Cafe', target: { kind: 'deal' } });
    expect(ask('deals', [], 'ben', 'lead').headline).toBe('No deals in Lead for Ben Lim.');
    expect(isOpenStage('lead')).toBe(true);
    expect(isOpenStage('won')).toBe(false);
  });

  it('lists late deals, longest waiting first', () => {
    const answer = ask('late', [deal('me', 10_000, { expectedOn: '2026-12-22' }), deal('ben', 20_000, { expectedOn: '2026-12-01' }), deal('ben', 1, { expectedOn: '2026-12-23' }), deal('me', 1, { expectedOn: null })]);
    expect(plain(answer.headline)).toMatch(/^2 deals are late, worth .*300(\.00)?\.$/);
    expect(answer.rows[0].detail).toBe('Expected 1 Dec 2026 · Ben Lim · Hijau Cafe');
    expect(ask('late', []).headline).toBe('No deals are late.');
  });
});
