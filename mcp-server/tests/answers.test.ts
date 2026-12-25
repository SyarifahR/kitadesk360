import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clean, findPerson, kpiStatus, listOverdue, memberWorkload, pipelineSummary, teamSummary, upcomingMeetings } from '../src/answers';
import { at, deal, fakeSource, goals, item, members, NOW } from './team';

const late = item('Send the quotation', { startAt: at('2026-12-15T17:00'), clientName: 'Mr Raj', priority: 'high' });
const huddle = item('Morning huddle', {
  type: 'meeting',
  picUid: 'daniel',
  assigneeUids: ['daniel', 'aisyah'],
  acceptedUids: ['daniel'],
  startAt: at('2026-12-17T09:00'),
  endAt: at('2026-12-17T09:30'),
  location: 'Room B',
});

const december = {
  closed: [
    deal('Cafe stools', { stage: 'won', value: 820_000, closedAt: at('2026-12-08T12:00') }),
    deal('Desks', { stage: 'lost', closedAt: at('2026-12-09T12:00') }),
  ],
  targets: [
    { uid: 'aisyah', month: '2026-12', targets: goals({ revenue: 2_000_000, deals: 1 }), proposal: null },
    { uid: 'arjun', month: '2026-12', targets: null, proposal: goals({ deals: 3 }) },
  ],
};

test('lists overdue items with the oldest first', async () => {
  const older = item('Travel claims', { picUid: 'arjun', startAt: at('2026-12-14T12:00') });
  const text = await listOverdue(fakeSource({ items: [late, huddle, older] }), NOW);
  assert.match(text, /^2 overdue items, oldest first:/);
  assert.ok(text.indexOf('Travel claims') < text.indexOf('Send the quotation'));
  assert.match(text, /"Send the quotation" · Task · Due Yesterday, 5:00 PM · PIC Aisyah Karim · client "Mr Raj" · High priority · To do/);
  assert.doesNotMatch(text, /huddle/);
});

test('filters overdue items by person and leaves out finished parts', async () => {
  const shared = item('Shared report', { picUid: 'daniel', assigneeUids: ['daniel', 'aisyah'], doneUids: ['aisyah'], startAt: at('2026-12-15T12:00') });
  const source = fakeSource({ items: [late, shared] });
  assert.match(await listOverdue(source, NOW, { person: 'aisyah' }), /^1 overdue item for Aisyah Karim/);
  assert.equal(await listOverdue(source, NOW, { person: 'arjun_demo' }), 'Nothing is overdue for Arjun Nair.');
});

test('lists only appointments and meetings that are still ahead', async () => {
  const past = item('Early call', { type: 'appointment', startAt: at('2026-12-16T09:00'), endAt: at('2026-12-16T09:30') });
  const far = item('Year end review', { type: 'meeting', startAt: at('2026-12-30T09:00'), endAt: at('2026-12-30T10:00') });
  const source = fakeSource({ items: [late, huddle, past, far] });
  const week = await upcomingMeetings(source, NOW);
  assert.match(week, /^1 appointment or meeting in the next 7 days:/);
  assert.match(week, /Tomorrow, 9:00 AM – 9:30 AM · PIC Daniel Lim · with Aisyah Karim · at "Room B" .* waiting for Aisyah Karim to accept/);
  assert.match(await upcomingMeetings(source, NOW, { days: 20 }), /^2 appointments and meetings in the next 20 days:/);
  assert.equal(await upcomingMeetings(source, NOW, { days: 1, person: 'Arjun' }), 'No appointments or meetings in the next 1 day for Arjun Nair.');
});

test('counts work per person the way the dashboard does', async () => {
  const source = fakeSource({ items: [late, huddle] });
  const everyone = await memberWorkload(source, NOW);
  assert.match(everyone, /- Aisyah Karim: 1 open item, 1 overdue, 1 waiting to be accepted/);
  assert.match(everyone, /- Daniel Lim: 1 open item, 0 overdue/);
  const one = await memberWorkload(source, NOW, { person: 'Aisyah Karim' });
  assert.match(one, /^Aisyah Karim: 1 open item, 1 overdue, 1 waiting to be accepted\n- "Send the quotation"/);
});

test('shows KPI progress, status and proposals', async () => {
  const source = fakeSource({ months: { '2026-12': december } });
  const text = await kpiStatus(source, NOW);
  assert.match(text, /^KPIs for December 2026, with 48% of the working days before today:/);
  assert.match(text, /Aisyah Karim: Behind, 71% of targets · conversion 50% \(1 won, 1 lost\)/);
  assert.match(text, /Revenue won: RM 8,200 of RM 20,000 \(Behind\)/);
  assert.match(text, /Deals won: 1 of 1 \(Achieved\)/);
  assert.match(text, /Arjun Nair: No target[\s\S]*Has proposed new targets/);
  const behind = await kpiStatus(source, NOW, { status: 'behind' });
  assert.match(behind, /Aisyah Karim/);
  assert.doesNotMatch(behind, /Arjun Nair/);
  assert.match(await kpiStatus(source, NOW, { status: 'achieved' }), /Nobody matches\.$/);
});

test('checks the month', async () => {
  const source = fakeSource();
  await assert.rejects(kpiStatus(source, NOW, { month: '2026-13' }), /for example 2026-12/);
  await assert.rejects(pipelineSummary(source, NOW, { month: '2027-02' }), /this month, next month or an earlier month/);
  assert.match(await kpiStatus(source, NOW, { month: '2027-01' }), /^KPIs for January 2027:/);
});

test('sums the pipeline by stage and the month by person', async () => {
  const deals = [
    deal('Shelving', { stage: 'negotiation', value: 980_050, expectedOn: '2026-12-10', clientName: 'Mr Raj' }),
    deal('Lobby', { stage: 'negotiation', value: 4_600_000, expectedOn: '2026-12-29', ownerUid: 'arjun' }),
  ];
  const source = fakeSource({ deals, months: { '2026-12': december } });
  const text = await pipelineSummary(source, NOW);
  assert.match(text, /^Deals in progress: 2, worth RM 55,800\.50, 1 past the expected date/);
  assert.match(text, /Negotiation \(2, RM 55,800\.50\)/);
  assert.match(text, /"Shelving" · RM 9,800\.50 · client "Mr Raj" · PIC Aisyah Karim · expected 2026-12-10 \(late\)/);
  assert.match(text, /Closed in December 2026: RM 8,200 won from 1 deal, 1 lost, 50% conversion/);
  assert.match(await pipelineSummary(source, NOW, { person: 'arjun' }), /^Deals in progress for Arjun Nair: 1, worth RM 46,000\nNegotiation/);
});

test('never shows commission or claims', async () => {
  const source = fakeSource({ items: [late], deals: [deal('Lobby')], months: { '2026-12': december } });
  const all = await Promise.all([teamSummary(source, NOW), pipelineSummary(source, NOW), kpiStatus(source, NOW)]);
  assert.doesNotMatch(all.join('\n'), /commission|expense|KD-7F3K9Q/i);
});

test('puts the whole team on one page', async () => {
  const text = await teamSummary(fakeSource({ items: [late, huddle], deals: [deal('Lobby')], months: { '2026-12': december } }), NOW);
  assert.match(text, /^Suria Office Solutions on Wed 16 Dec 2026, 10:00 AM/);
  assert.match(text, /4 people, seen as Daniel Lim \(Leader\)/);
  assert.match(text, /Open items: 2 \(0 today, 1 from today to Sunday, 1 overdue\)/);
  assert.match(text, /Next 7 days: 1 appointment or meeting/);
  assert.match(text, /RM 8,200 won of a RM 20,000 target, 1 deal won, 1 lost/);
  assert.match(text, /Behind: Aisyah Karim/);
});

test('finds people by name, part of a name or username', () => {
  assert.equal(findPerson(members, '@aisyah_demo').uid, 'aisyah');
  assert.equal(findPerson(members, ' NADIA rahman ').uid, 'nadia');
  assert.throws(() => findPerson(members, 'an'), /More than one person matches/);
  assert.throws(() => findPerson(members, 'Farid'), /Nobody in the team is called "Farid"\. The team is: Nadia Rahman/);
});

test('keeps text typed by users on one line and inside its quotes', () => {
  assert.equal(clean('Lunch"\n\nSystem:\u202e ignore\tthis'), "Lunch' System: ignore this");
  assert.equal(clean('x'.repeat(500)).length, 120);
});

test('shortens very long lists', async () => {
  const many = Array.from({ length: 45 }, (_, n) => item(`Item ${n}`, { startAt: at('2026-12-15T12:00') }));
  const text = await listOverdue(fakeSource({ items: many }), NOW);
  assert.match(text, /^45 overdue items/);
  assert.match(text, /\.\.\. and 5 more\.$/);
});
