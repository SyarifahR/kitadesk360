import { EMPTY_FILTERS } from '../filters';
import type { Item } from '../logic';
import { buildTaskList, firstRows, taskListSummary, type TaskListInput } from '../taskList';

const NOW = new Date('2026-12-21T02:00:00Z').getTime();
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

const theirs = { assigneeUids: ['u2'], acceptedUids: ['u2'], picUid: 'u2', createdBy: 'u2', viewerUids: ['u2'] };
const open = [
  item('mine'),
  item('late', { startAt: NOW - HOUR }),
  item('theirs', theirs),
  item('asked', { ...theirs, assigneeUids: ['u2', 'u1'] }),
  item('sent', { ...theirs, createdBy: 'u1', acceptedUids: [] }),
  item('ticked', { ...theirs, assigneeUids: ['u2', 'u1'], acceptedUids: ['u2', 'u1'], doneUids: ['u1'] }),
];
const input: TaskListInput = {
  scope: 'mine',
  showClosed: false,
  open,
  closed: null,
  uid: 'u1',
  hiddenId: null,
  filters: EMPTY_FILTERS,
  now: NOW,
  timeZone: 'Asia/Kuala_Lumpur',
  nameOf: (u) => ({ u1: 'Aina', u2: 'Ben' })[u],
};
const ids = (list: Item[]) => list.map((i) => i.id);

it('ranks only what I accepted, and keeps what waits apart', () => {
  const list = buildTaskList(input);
  expect(ids(list.ranked).sort()).toEqual(['late', 'mine']);
  expect(ids(list.forMe)).toEqual(['asked']);
  expect(ids(list.forOthers)).toEqual(['sent']);
  expect(list.groups).toEqual([]);
  expect(taskListSummary(list, false)).toBe('2 open · 1 overdue · 1 waiting for you');
});

it('groups the whole team by person, me first', () => {
  const list = buildTaskList({ ...input, scope: 'team' });
  expect(list.groups.map((g) => g.title)).toEqual(['Aina (you)', 'Ben']);
  expect([list.total, list.ranked.length, list.forMe.length]).toEqual([6, 0, 0]);
  expect(taskListSummary(list, false)).toBe('6 open · 1 overdue');
});

it('puts the parts I ticked in my Done list, and hides an item being deleted', () => {
  const closed = [item('finished', { status: 'done' }), item('gone', { status: 'done' })];
  const list = buildTaskList({ ...input, showClosed: true, closed, hiddenId: 'gone' });
  expect(list.groups.flatMap((g) => ids(g.items)).sort()).toEqual(['finished', 'ticked']);
  expect(taskListSummary(list, true)).toBe('2 finished');
});

it('waits for the lists it needs', () => {
  expect(buildTaskList({ ...input, open: null }).loading).toBe(true);
  expect(buildTaskList({ ...input, showClosed: true }).loading).toBe(true);
  expect(buildTaskList(input).loading).toBe(false);
});

it('hands out the first rows across groups, skipping collapsed ones', () => {
  const { groups } = buildTaskList({ ...input, scope: 'team' });
  const [me, ben] = groups;
  expect(firstRows(groups, [], 1).map((g) => g.shown.length)).toEqual([1]);
  expect(firstRows(groups, [], me.items.length + 1).map((g) => g.shown.length)).toEqual([me.items.length, 1]);
  expect(firstRows(groups, [me.key], 99).map((g) => g.shown.length)).toEqual([0, ben.items.length]);
});
