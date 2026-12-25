import {
  acceptedAfter,
  assignedText,
  canSeeTicks,
  canSetStatus,
  canTickPart,
  forMe,
  insertMention,
  isDoneFor,
  mentionedUids,
  mentionSuggestions,
  awaitingUids,
  canRankItem,
  isAwaiting,
  rankAfter,
  rescheduleText,
  withMyRank,
  addMinutesToTime,
  canAssignOthers,
  canDeclineItem,
  canEditItem,
  canDeleteItem,
  canManageItem,
  canSeeItem,
  changeType,
  compareByTime,
  copyTitle,
  declineFields,
  dayLabel,
  describeChanges,
  draftToFields,
  duplicateDraft,
  formatWhen,
  hasChanges,
  isOverdue,
  itemFieldsOf,
  itemToDraft,
  minutesBetween,
  newDraft,
  nextSlot,
  peopleFor,
  telUrl,
  toInstant,
  toggleValue,
  validateItemDraft,
  whatsappNumber,
  whatsappUrl,
  type Item,
  type ItemDraft,
  lengthOf,
  rescheduledFields,
  scheduleError,
  scheduleOf,
} from '../logic';
import { parseItem } from '../model';
import { RANK_BASE } from '../ranking';

const KL = 'Asia/Kuala_Lumpur';
const at = (iso: string) => new Date(iso).getTime();
const NOW = at('2026-12-20T02:10:00Z');

const baseItem: Item = {
  id: 'i1',
  type: 'appointment',
  title: 'Demo with ABC',
  notes: '',
  priority: 'medium',
  status: 'todo',
  startAt: at('2026-12-21T02:00:00Z'),
  endAt: at('2026-12-21T03:00:00Z'),
  assigneeUids: ['u1'],
  visibility: 'team',
  viewerUids: ['u1'],
  declinedUids: [],
  acceptedUids: ['u1'],
  rankBy: {},
  createdBy: 'u1',
  picUid: 'u1',
  doneUids: [],
  clientName: 'Encik Ali',
  clientId: null,
  clientPhone: '012-345 6789',
  location: 'PJ',
  sortOrder: 0,
  demo: false,
  legacy: false,
  schemaVersion: 4,
};

function draft(patch: Partial<ItemDraft> = {}): ItemDraft {
  return { ...newDraft({ type: 'appointment', now: NOW, timeZone: KL, picUid: 'u1' }), title: 'Visit', ...patch };
}

describe('times in the organisation time zone', () => {
  it('turns a local date and time into an instant', () => {
    expect(toInstant('2026-12-20', '09:30', KL)).toBe(at('2026-12-20T01:30:00Z'));
    expect(toInstant('2026-02-30', '09:30', KL)).toBeNull();
    expect(toInstant('2026-12-20', '25:00', KL)).toBeNull();
  });

  it('suggests the next half-hour slot', () => {
    expect(nextSlot(NOW, KL)).toEqual({ date: '2026-12-20', time: '10:30' });
    expect(nextSlot(at('2026-12-20T15:50:00Z'), KL)).toEqual({ date: '2026-12-21', time: '00:00' });
  });

  it('adds and measures minutes', () => {
    expect(addMinutesToTime('09:30', 60)).toBe('10:30');
    expect(addMinutesToTime('23:30', 60)).toBe('23:59');
    expect(minutesBetween('09:00', '10:15')).toBe(75);
  });
});

describe('drafts', () => {
  it('starts a new draft with sensible defaults', () => {
    const d = newDraft({ type: 'task', now: NOW, timeZone: KL, picUid: 'u1' });
    expect(d).toMatchObject({ date: '2026-12-20', startTime: '10:30', status: 'todo', priority: 'medium', reminderOffsets: [0] });
    expect(newDraft({ type: 'meeting', now: NOW, timeZone: KL, picUid: 'u1', date: '2026-12-24', time: '14:00' })).toMatchObject({
      date: '2026-12-24',
      startTime: '14:00',
      endTime: '15:00',
    });
  });

  it('switches the default reminder with the type unless it was changed', () => {
    const task = newDraft({ type: 'task', now: NOW, timeZone: KL, picUid: 'u1' });
    expect(changeType(task, 'meeting').reminderOffsets).toEqual([30]);
    expect(changeType({ ...task, reminderOffsets: [1440] }, 'meeting').reminderOffsets).toEqual([1440]);
  });

  it('round-trips an item through a draft', () => {
    const d = itemToDraft(baseItem, KL);
    expect(d).toMatchObject({ date: '2026-12-21', startTime: '10:00', endTime: '11:00', clientName: 'Encik Ali' });
    expect(draftToFields(d, KL, 0, 'u1')).toEqual(itemFieldsOf(baseItem));
  });

  it('duplicates as a fresh to-do with a copy title', () => {
    expect(duplicateDraft({ ...baseItem, status: 'done' }, KL)).toMatchObject({ title: 'Demo with ABC (copy)', status: 'todo' });
    expect(copyTitle('x'.repeat(100))).toBe('x'.repeat(100));
  });

  it('drops fields that do not apply to the type', () => {
    const fields = draftToFields(draft({ type: 'task', clientId: 'c1', clientName: 'A', location: 'B' }), KL, 5, 'u1');
    expect(fields).toMatchObject({ endAt: null, clientId: 'c1', clientName: 'A', location: null });
    expect(draftToFields(draft({ clientId: 'c1', clientName: ' ' }), KL, 5, 'u1').clientId).toBeNull();
    expect(fields).not.toHaveProperty('reminderOffsets');
    const meeting = draftToFields(draft({ type: 'meeting', clientId: 'c1', clientName: 'A', picUid: 'u2', memberUids: ['u3', 'u3', 'u2'] }), KL, 5, 'u1');
    expect(meeting).toMatchObject({ clientId: null, clientName: null, picUid: 'u2', assigneeUids: ['u2', 'u3'], acceptedUids: [], doneUids: [] });
  });

  it('validates the draft', () => {
    expect(validateItemDraft(draft())).toEqual({});
    expect(validateItemDraft(draft({ title: '  ' })).title).toBeDefined();
    expect(validateItemDraft(draft({ startTime: '10:00', endTime: '09:00' })).endTime).toBeDefined();
    expect(validateItemDraft(draft({ type: 'task', startTime: '10:00', endTime: '09:00' })).endTime).toBeUndefined();
    const overnight = draft({ startTime: '23:30', endTime: '00:30' });
    expect(validateItemDraft({ ...overnight, title: 'New title' }, overnight).endTime).toBeUndefined();
    expect(validateItemDraft({ ...overnight, endTime: '00:45' }, overnight).endTime).toBeDefined();
    expect(validateItemDraft(draft({ clientPhone: 'call me' })).clientPhone).toBeDefined();
    expect(validateItemDraft(draft({ clientPhone: '+60 12-345 6789' })).clientPhone).toBeUndefined();
    expect(validateItemDraft(draft({ date: '' })).date).toBeDefined();
    expect(validateItemDraft(draft({ picUid: '' })).picUid).toBeDefined();
    expect(validateItemDraft(draft({ picUid: '', visibility: 'private' })).picUid).toBeUndefined();
  });
});

describe('lists and labels', () => {
  it('flags open items that are past their time', () => {
    expect(isOverdue({ ...baseItem, endAt: NOW - 1 }, NOW)).toBe(true);
    expect(isOverdue({ ...baseItem, endAt: NOW - 1, status: 'done' }, NOW)).toBe(false);
    expect(isOverdue({ ...baseItem, startAt: NOW + 1, endAt: null }, NOW)).toBe(false);
  });

  it('sorts by time, then priority', () => {
    const a = { ...baseItem, id: 'a', priority: 'low' as const };
    const b = { ...baseItem, id: 'b', priority: 'urgent' as const };
    const c = { ...baseItem, id: 'c', startAt: baseItem.startAt - 1 };
    expect([a, b, c].sort(compareByTime).map((i) => i.id)).toEqual(['c', 'b', 'a']);
  });

  it('describes when an item happens', () => {
    expect(dayLabel(NOW, KL, NOW)).toBe('Today');
    expect(formatWhen(baseItem, KL, NOW)).toBe('Tomorrow, 10:00 AM – 11:00 AM');
    expect(formatWhen({ ...baseItem, type: 'task', endAt: null }, KL, NOW)).toBe('Due Tomorrow, 10:00 AM');
    expect(dayLabel(at('2026-12-25T02:00:00Z'), KL, NOW)).toBe('Fri 25 Dec');
  });

  it('builds call and WhatsApp links for Malaysian numbers', () => {
    expect(whatsappNumber('012-345 6789')).toBe('60123456789');
    expect(whatsappNumber('+60 12 345 6789')).toBe('60123456789');
    expect(whatsappNumber('0065 9123 4567')).toBe('6591234567');
    expect(whatsappNumber('123')).toBeNull();
    expect(whatsappUrl('012-345 6789')).toBe('https://wa.me/60123456789');
    expect(telUrl('012-345 6789')).toBe('tel:0123456789');
    expect(telUrl('12')).toBeNull();
  });

  it('toggles values in a list', () => {
    expect(toggleValue([1, 2], 2)).toEqual([1]);
    expect(toggleValue([1], 2)).toEqual([1, 2]);
  });
});

describe('permissions', () => {
  it('lets the assignee, creator and managers edit', () => {
    const others = { ...baseItem, picUid: 'u4', assigneeUids: ['u4', 'u2'], acceptedUids: ['u4'], createdBy: 'u3' };
    expect(canEditItem(others, 'u2')).toBe(false);
    expect(canEditItem(baseItem, 'u1')).toBe(true);
    expect(canEditItem(others, 'u1')).toBe(false);
    expect(canEditItem(others, 'u4')).toBe(true);
    expect(canManageItem(others, 'u4')).toBe(false);
    expect(canManageItem(others, 'u3')).toBe(true);
    expect(canDeclineItem(others, 'u2')).toBe(true);
    expect(canDeclineItem(others, 'u3')).toBe(false);
    expect(canSeeItem({ ...others, visibility: 'people', viewerUids: ['u3', 'u2'] }, 'u1')).toBe(false);
    expect(canSeeItem({ ...others, visibility: 'people', viewerUids: ['u3', 'u2'] }, 'u2')).toBe(true);
    expect(canAssignOthers('member')).toBe(false);
    expect(canAssignOthers('owner')).toBe(true);
  });
});

describe('items left behind', () => {
  const left = { ...baseItem, createdBy: 'gone' };
  const team = { ownerUid: 'boss', byUid: new Map([['boss', {}], ['u1', {}]]) };

  it('lets only the Owner delete an item whose creator is no longer in the team', () => {
    expect(canDeleteItem(left, 'boss', team)).toBe(true);
    expect(canDeleteItem(left, 'u1', team)).toBe(false);
  });

  it('keeps the items of current members for their creator only', () => {
    const mine = { ...baseItem, createdBy: 'u1' };
    expect(canDeleteItem(mine, 'boss', team)).toBe(false);
    expect(canDeleteItem(mine, 'u1', team)).toBe(true);
  });

  it('waits until the members list has loaded', () => {
    expect(canDeleteItem(left, 'boss', { ...team, byUid: new Map() })).toBe(false);
  });
});

describe('change history summaries', () => {
  const names = (uid: string) => ({ u1: 'Aina', u2: 'Ben' })[uid] ?? 'someone';
  const before = itemFieldsOf(baseItem);

  it('names a status change', () => {
    expect(describeChanges(before, { ...before, status: 'done' }, names, KL)).toEqual({
      action: 'status',
      summary: 'Status To do → Done',
    });
  });

  it('names a reassignment', () => {
    const result = describeChanges(before, { ...before, picUid: 'u2', assigneeUids: ['u2', 'u3'] }, names, KL);
    expect(result.action).toBe('reassign');
    expect(result.summary).toMatch(/^PIC Aina → Ben; added /);
    expect(describeChanges(before, { ...before, visibility: 'private' }, names, KL).summary).toBe(
      'Visibility Everyone in the team → Only me',
    );
  });

  it('lists several edits', () => {
    const result = describeChanges(
      before,
      { ...before, title: 'New', priority: 'high', startAt: before.startAt + 3600000, notes: 'x' },
      names,
      KL,
    );
    expect(result.action).toBe('edit');
    expect(result.summary).toBe('Title "Demo with ABC" → "New"; priority Medium → High; time 21 Dec 10:00 AM → 21 Dec 11:00 AM; details updated');
  });

  it('notices when nothing changed', () => {
    expect(hasChanges(before, { ...before, sortOrder: 99 })).toBe(false);
    expect(hasChanges(before, { ...before, doneUids: ['u1'] })).toBe(false);
    expect(hasChanges(before, { ...before, location: 'KL' })).toBe(true);
  });
});

describe('assignees and visibility', () => {
  it('works out who is assigned and who can see it', () => {
    expect(peopleFor({ visibility: 'team', picUid: 'u2', memberUids: ['u3', 'u2'], sharedWithUids: ['u9'] }, 'u1')).toEqual({
      picUid: 'u2',
      assigneeUids: ['u2', 'u3'],
      viewerUids: ['u1', 'u2', 'u3'],
    });
    expect(peopleFor({ visibility: 'people', picUid: 'u2', memberUids: [], sharedWithUids: ['u9', 'u2'] }, 'u1')).toEqual({
      picUid: 'u2',
      assigneeUids: ['u2'],
      viewerUids: ['u1', 'u2', 'u9'],
    });
    expect(peopleFor({ visibility: 'private', picUid: 'u2', memberUids: ['u3'], sharedWithUids: ['u9'] }, 'u1')).toEqual({
      picUid: 'u1',
      assigneeUids: ['u1'],
      viewerUids: ['u1'],
    });
  });

  it('recovers chosen viewers when editing', () => {
    const item = { ...baseItem, visibility: 'people' as const, assigneeUids: ['u2'], viewerUids: ['u1', 'u2', 'u9'] };
    expect(itemToDraft(item, KL).sharedWithUids).toEqual(['u9']);
  });

  it('hands the PIC role back to the creator when the PIC declines', () => {
    const fields = itemFieldsOf({ ...baseItem, createdBy: 'u0', picUid: 'u1', assigneeUids: ['u1', 'u2'], acceptedUids: ['u2'], doneUids: ['u2'] });
    expect(declineFields(fields, 'u0', 'u2')).toMatchObject({ picUid: 'u1', assigneeUids: ['u1'], declinedUids: ['u2'], doneUids: [] });
    expect(declineFields(fields, 'u0', 'u1')).toMatchObject({
      picUid: 'u0',
      assigneeUids: ['u0', 'u2'],
      acceptedUids: ['u0', 'u2'],
      declinedUids: ['u1'],
    });
  });
});

describe('parseItem', () => {
  it('reads an item saved before several assignees existed', () => {
    const ts = (ms: number) => ({ toMillis: () => ms });
    const { assigneeUids: _a, visibility: _v, viewerUids: _w, declinedUids: _d, legacy: _l, ...rest } = baseItem;
    const item = parseItem('i1', { ...rest, startAt: ts(baseItem.startAt), endAt: ts(baseItem.endAt as number), assigneeUid: 'u2', schemaVersion: 1 });
    expect(item).toMatchObject({ assigneeUids: ['u2'], visibility: 'team', viewerUids: ['u1', 'u2'], legacy: true });
  });

  const ts = (ms: number) => ({ toMillis: () => ms });

  it('reads a stored item', () => {
    const item = parseItem('i1', {
      ...baseItem,
      schemaVersion: 2,
      startAt: ts(baseItem.startAt),
      endAt: ts(baseItem.endAt as number),
      reminderOffsets: [30, 7],
      demo: true,
    });
    expect(item).toEqual({ ...baseItem, demo: true, schemaVersion: 2 });
  });

  it('turns meeting attendees into people involved when reading an older item', () => {
    const item = parseItem('i1', {
      ...baseItem,
      type: 'meeting',
      schemaVersion: 3,
      picUid: undefined,
      doneUids: undefined,
      startAt: ts(baseItem.startAt),
      endAt: ts(baseItem.endAt as number),
      assigneeUids: ['u2'],
      viewerUids: ['u1', 'u2'],
      acceptedUids: ['u2'],
      attendeeUids: ['u3', 'u1'],
    });
    expect(item).toMatchObject({
      picUid: 'u2',
      assigneeUids: ['u2', 'u3', 'u1'],
      viewerUids: ['u1', 'u2', 'u3'],
      acceptedUids: ['u1', 'u2'],
      doneUids: [],
    });
  });

  it('rejects broken documents', () => {
    expect(parseItem('i1', undefined)).toBeNull();
    expect(parseItem('i1', { ...baseItem, type: 'party' })).toBeNull();
    expect(parseItem('i1', { ...baseItem, startAt: 'soon' })).toBeNull();
    expect(parseItem('i1', { ...baseItem, title: '' })).toBeNull();
  });
});

describe('accepting assignments', () => {
  it('keeps acceptance only for people still assigned, and the creator always accepts their own', () => {
    expect(acceptedAfter(['u1', 'u2'], 'u1')).toEqual(['u1']);
    expect(acceptedAfter(['u2', 'u3'], 'u1', ['u1', 'u2'])).toEqual(['u2']);
    expect(acceptedAfter(['u2'], 'u1', ['u2', 'u3'])).toEqual(['u2']);
    expect(rankAfter({ u2: RANK_BASE, u3: RANK_BASE + 1 }, ['u2'])).toEqual({ u2: RANK_BASE });
  });

  it('treats older items assigned by someone else as waiting', () => {
    const stored = parseItem('i9', {
      type: 'task',
      title: 'Call back',
      startAt: NOW,
      assigneeUids: ['u2', 'u3'],
      viewerUids: ['u1', 'u2', 'u3'],
      visibility: 'team',
      createdBy: 'u1',
      rankBy: { u2: RANK_BASE + 5 },
      schemaVersion: 2,
    });
    expect(stored?.acceptedUids).toEqual([]);
    expect(stored?.rankBy).toEqual({});
    expect(isAwaiting(stored!, 'u2')).toBe(true);
    expect(awaitingUids(stored!)).toEqual(['u2', 'u3']);
  });

  it('uses each person’s own order', () => {
    const shared = { ...baseItem, assigneeUids: ['u1', 'u2'], acceptedUids: ['u1', 'u2'], rankBy: { u2: RANK_BASE + 9 } };
    expect(withMyRank(shared, 'u2').sortOrder).toBe(RANK_BASE + 9);
    expect(withMyRank(shared, 'u1').sortOrder).toBe(0);
    expect(canRankItem(shared, 'u2')).toBe(true);
    expect(canRankItem({ ...shared, acceptedUids: ['u1'] }, 'u2')).toBe(false);
  });

  it('declining drops your acceptance and your order', () => {
    const fields = itemFieldsOf({ ...baseItem, createdBy: 'u3', assigneeUids: ['u2'], acceptedUids: ['u2'], rankBy: { u2: RANK_BASE } });
    const after = declineFields(fields, 'u3', 'u2');
    expect(after.assigneeUids).toEqual(['u3']);
    expect(after.acceptedUids).toEqual(['u3']);
    expect(after.rankBy).toEqual({});
  });

  it('describes a new time for the notice', () => {
    expect(rescheduleText(baseItem, baseItem, KL)).toBeNull();
    expect(rescheduleText(baseItem, { ...baseItem, startAt: baseItem.startAt + 3600000, endAt: (baseItem.endAt as number) + 3600000 }, KL)).toBe(
      'New time: Mon 21 Dec, 11:00 AM to 12:00 PM',
    );
    expect(rescheduleText(baseItem, { ...baseItem, type: 'task', endAt: null }, KL)).toBe('New due time: Mon 21 Dec, 10:00 AM');
  });
});

describe('PIC and personal ticks', () => {
  const team = { ...baseItem, createdBy: 'u0', picUid: 'u1', assigneeUids: ['u1', 'u2', 'u3'], acceptedUids: ['u1', 'u2'], doneUids: ['u2'] };

  it('lets only the PIC set the status and the others tick their own part', () => {
    expect(canSetStatus(team, 'u1')).toBe(true);
    expect(canSetStatus(team, 'u2')).toBe(false);
    expect(canSetStatus(team, 'u0')).toBe(false);
    expect(canTickPart(team, 'u2')).toBe(true);
    expect(canTickPart(team, 'u3')).toBe(false);
    expect(canTickPart(team, 'u1')).toBe(false);
  });

  it('lets the creator and an accepted PIC edit, but not the people involved', () => {
    expect(canEditItem(team, 'u0')).toBe(true);
    expect(canEditItem(team, 'u1')).toBe(true);
    expect(canEditItem(team, 'u2')).toBe(false);
    expect(canEditItem({ ...team, acceptedUids: ['u2'] }, 'u1')).toBe(false);
  });

  it('shows ticks to the PIC and the creator only', () => {
    expect(canSeeTicks(team, 'u1')).toBe(true);
    expect(canSeeTicks(team, 'u0')).toBe(true);
    expect(canSeeTicks(team, 'u2')).toBe(false);
  });

  it('marks an item done in my own list once I tick my part', () => {
    expect(isDoneFor(team, 'u2')).toBe(true);
    expect(forMe(team, 'u2').status).toBe('done');
    expect(forMe(team, 'u1').status).toBe('todo');
    expect(isDoneFor({ ...team, status: 'done' }, 'u3')).toBe(true);
  });
});

describe('mentions', () => {
  const people = [
    { uid: 'u1', username: 'aina', fullName: 'Aina Rahman' },
    { uid: 'u2', username: 'ben_lim', fullName: 'Ben Lim' },
  ];

  it('suggests people while typing after @', () => {
    expect(mentionSuggestions('Hi @b', people, 'u1').map((p) => p.uid)).toEqual(['u2']);
    expect(mentionSuggestions('Hi @', people, 'u1').map((p) => p.uid)).toEqual(['u2']);
    expect(mentionSuggestions('Hi there', people, 'u1')).toEqual([]);
    expect(mentionSuggestions('email@b', people, 'u1')).toEqual([]);
  });

  it('inserts the username and finds who was mentioned', () => {
    expect(insertMention('Hi @be', 'ben_lim')).toBe('Hi @ben_lim ');
    expect(mentionedUids('Thanks @ben_lim and @aina, see @nobody', people, 'u1')).toEqual(['u2']);
    expect(mentionedUids('mail me at x@ben_lim.com', people, 'u1')).toEqual([]);
  });
});

describe('rescheduling', () => {
  it('reads the current date and time in the organisation time zone', () => {
    expect(scheduleOf(baseItem, KL)).toEqual({ date: '2026-12-21', startTime: '10:00', endTime: '11:00' });
  });

  it('reads the length to keep when the start moves', () => {
    expect(lengthOf('10:00', '11:30')).toBe(90);
    expect(lengthOf('10:00', '10:00')).toBe(60);
    expect(addMinutesToTime('23:00', lengthOf('10:00', '12:00'))).toBe('23:59');
  });

  it('changes only the start and end', () => {
    const next = rescheduledFields(baseItem, { date: '2026-12-24', startTime: '14:00', endTime: '15:00' }, KL);
    expect(next).toEqual({ ...itemFieldsOf(baseItem), startAt: at('2026-12-24T06:00:00Z'), endAt: at('2026-12-24T07:00:00Z') });
  });

  it('gives tasks no end time and rejects an end before the start', () => {
    const task = { ...baseItem, type: 'task' as const, endAt: null };
    expect(rescheduledFields(task, { date: '2026-12-24', startTime: '14:00', endTime: '09:00' }, KL).endAt).toBeNull();
    expect(scheduleError('meeting', { date: '2026-12-24', startTime: '14:00', endTime: '14:00' })).toBe('End time must be after the start time.');
    expect(() => rescheduledFields(baseItem, { date: '2026-12-24', startTime: '14:00', endTime: '13:00' }, KL)).toThrow('End time');
  });
});

describe('assignment wording', () => {
  it('uses the right article for each type', () => {
    expect(assignedText('appointment', false)).toBe('Added you to an appointment. Accept it or send feedback.');
    expect(assignedText('task', true)).toBe('Made you the PIC of a task. Accept it or send feedback.');
  });
});
