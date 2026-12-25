import { activeFilterCount, applyFilters, EMPTY_FILTERS, groupItems, matchesWhen } from '../filters';
import type { Item } from '../logic';

const KL = 'Asia/Kuala_Lumpur';
const at = (iso: string) => new Date(iso).getTime();
const NOW = at('2026-12-21T02:00:00Z');
const HOUR = 3600000;

function item(id: string, patch: Partial<Item> = {}): Item {
  return {
    id,
    type: 'task',
    title: id,
    notes: '',
    priority: 'medium',
    status: 'todo',
    startAt: NOW + HOUR,
    endAt: null,
    assigneeUids: ['u1'],
    visibility: 'team',
    viewerUids: ['u1'],
    declinedUids: [],
    acceptedUids: ['u1'],
    rankBy: {},
    createdBy: 'u1',
    picUid: 'u1',
    doneUids: [],
    clientName: null,
    clientId: null,
    clientPhone: null,
    location: null,
    sortOrder: 0,
    demo: false,
    legacy: false,
    schemaVersion: 4,
    ...patch,
  };
}

const names: Record<string, string> = { u1: 'Aina', u2: 'Ben', u3: 'Chong' };
const options = { now: NOW, timeZone: KL, closed: false, myUid: 'u2', nameOf: (u: string) => names[u] };

describe('filters', () => {
  it('counts active filters', () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
    expect(activeFilterCount({ type: 'meeting', when: 'today' })).toBe(2);
  });

  it('matches time windows in the organisation time zone', () => {
    expect(matchesWhen(item('a'), 'today', NOW, KL)).toBe(true);
    expect(matchesWhen(item('a', { startAt: NOW + 24 * HOUR }), 'today', NOW, KL)).toBe(false);
    expect(matchesWhen(item('a', { startAt: NOW + 5 * 24 * HOUR }), 'week', NOW, KL)).toBe(true);
    expect(matchesWhen(item('a', { startAt: NOW + 8 * 24 * HOUR }), 'week', NOW, KL)).toBe(false);
    expect(matchesWhen(item('a', { startAt: NOW + 8 * 24 * HOUR }), 'later', NOW, KL)).toBe(true);
    expect(matchesWhen(item('a', { startAt: NOW - HOUR }), 'overdue', NOW, KL)).toBe(true);
  });

  it('filters by type and time together', () => {
    const list = [
      item('a', { assigneeUids: ['u1', 'u2'], type: 'meeting', endAt: NOW + 2 * HOUR }),
      item('b', { assigneeUids: ['u2'] }),
      item('c', { assigneeUids: ['u3'], type: 'meeting', endAt: NOW + 2 * HOUR, priority: 'urgent' }),
    ];
    expect(applyFilters(list, { ...EMPTY_FILTERS, type: 'meeting' }, NOW, KL).map((i) => i.id)).toEqual(['a', 'c']);
    expect(applyFilters([...list, item('d', { type: 'meeting', startAt: NOW - 3 * HOUR, endAt: NOW - 2 * HOUR })], { type: 'meeting', when: 'overdue' }, NOW, KL).map((i) => i.id)).toEqual(['d']);
  });
});

describe('groupItems', () => {
  it('groups by person with me first, listing shared items under each person', () => {
    const groups = groupItems(
      [item('a', { assigneeUids: ['u1', 'u2'] }), item('b', { assigneeUids: ['u3'], acceptedUids: ['u3'], startAt: NOW - HOUR })],
      'person',
      options,
    );
    expect(groups.map((g) => [g.title, g.items.map((i) => i.id), g.overdue])).toEqual([
      ['Ben', ['a'], 0],
      ['Aina', ['a'], 0],
      ['Chong', ['b'], 1],
    ]);
  });

  it('counts work the same way as the workload card: not once ticked done, not overdue until accepted', () => {
    const late = { startAt: NOW - HOUR, assigneeUids: ['u1', 'u2'] };
    const groups = groupItems([item('ticked', { ...late, acceptedUids: ['u1', 'u2'], doneUids: ['u2'] }), item('asked', { ...late, acceptedUids: ['u1'] })], 'person', options);
    expect(groups.map((g) => [g.title, g.items.length, g.overdue])).toEqual([
      ['Ben', 1, 0],
      ['Aina', 2, 2],
    ]);
  });

  it('only shows the chosen people when filtering by person', () => {
    const groups = groupItems([item('a', { assigneeUids: ['u1', 'u2'] })], 'person', { ...options, onlyPeople: ['u1'] });
    expect(groups.map((g) => g.title)).toEqual(['Aina']);
  });

  it('groups by date with overdue first', () => {
    const groups = groupItems(
      [
        item('later', { startAt: NOW + 10 * 24 * HOUR }),
        item('today', { startAt: NOW + HOUR }),
        item('late', { startAt: NOW - HOUR }),
        item('tomorrow', { startAt: NOW + 24 * HOUR }),
      ],
      'date',
      options,
    );
    expect(groups.map((g) => g.title)).toEqual(['Overdue', 'Today', 'Tomorrow', 'Later']);
  });

  it('groups by type in a fixed order', () => {
    const groups = groupItems([item('t'), item('m', { type: 'meeting', endAt: NOW + 2 * HOUR })], 'type', options);
    expect(groups.map((g) => g.title)).toEqual(['Meetings', 'Tasks']);
  });
});
