import {
  activityDocId,
  agoLabel,
  EMPTY_HISTORY_FILTERS,
  groupByDay,
  historyFrom,
  historySources,
  nextToLoad,
  passedStart,
  recentActivity,
  timeOfActivityId,
  visibleHistory,
  type Activity,
  type HistoryFilters,
  type HistoryStream,
} from '../logic';
import { parseActivity } from '../model';

const KL = 'Asia/Kuala_Lumpur';
const kl = (date: string, time: string) => new Date(`${date}T${time}:00+08:00`).getTime();
const NOW = kl('2026-12-21', '15:00');

function entry(id: string, patch: Partial<Activity> = {}): Activity {
  return { id, actorUid: 'u1', action: 'edit', itemId: 'i1', itemType: 'task', itemTitle: 'Quote', visibility: 'team', summary: '', createdAt: NOW, ...patch };
}

describe('activity', () => {
  it('names records so the newest comes first, ahead of older random names', () => {
    const older = activityDocId(NOW);
    const newer = activityDocId(NOW + 1);
    expect([older, '0AbCdEfGh', newer, 'zzz'].sort((a, b) => (a < b ? -1 : 1))).toEqual([newer, older, '0AbCdEfGh', 'zzz']);
    expect(activityDocId(NOW)).not.toBe(activityDocId(NOW));
    expect(older).toHaveLength(25);
  });

  it('shows the latest changes and leaves out personal reordering', () => {
    const list = [entry('a', { createdAt: NOW - 5 }), entry('b', { action: 'reorder' }), entry('c'), entry('d', { createdAt: null })];
    expect(recentActivity(list, 2).map((a) => a.id)).toEqual(['d', 'c']);
  });

  it('says how long ago something happened', () => {
    expect(agoLabel(null, NOW, KL)).toBe('Just now');
    expect(agoLabel(NOW - 20_000, NOW, KL)).toBe('Just now');
    expect(agoLabel(NOW - 12 * 60_000, NOW, KL)).toBe('12 min ago');
    expect(agoLabel(kl('2026-12-21', '09:05'), NOW, KL)).toBe('Today, 9:05 AM');
    expect(agoLabel(kl('2026-12-20', '18:30'), NOW, KL)).toBe('20 Dec, 6:30 PM');
  });

  it('reads saved records and skips broken ones', () => {
    const data = { actorUid: 'u1', action: 'create', itemId: 'i1', itemType: 'task', itemTitle: 'Quote', visibility: 'people', summary: 'x', createdAt: { toMillis: () => 5 } };
    expect(parseActivity('a', data)).toMatchObject({ id: 'a', action: 'create', visibility: 'people', createdAt: 5 });
    expect(parseActivity('a', { ...data, action: 'hack' })).toBeNull();
    expect(parseActivity('a', { ...data, actorUid: 1 })).toBeNull();
    expect(parseActivity('a', undefined)).toBeNull();
  });
});

function stream(ids: string[], done: boolean, patch: Partial<Activity> = {}): HistoryStream {
  return { source: { visibility: 'team' }, list: ids.map((id, i) => entry(id, { createdAt: NOW - i * 1000, ...patch })), lastId: ids.at(-1) ?? null, done };
}

describe('history paging', () => {
  const show = (streams: HistoryStream[], patch: Partial<HistoryFilters> = {}, scope: 'team' | 'mine' = 'team', from: number | null = null) =>
    visibleHistory(streams, scope, 'u1', { ...EMPTY_HISTORY_FILTERS, ...patch }, from).map((a) => a.id);

  it('lets Owners and Leaders see shared items they are in, and Members only team items', () => {
    expect(historySources('team', 'u1', true)).toEqual([{ visibility: 'team' }, { viewer: 'u1' }]);
    expect(historySources('team', 'u1', false)).toEqual([{ visibility: 'team' }]);
    expect(historySources('mine', 'u1', true)).toEqual([{ viewer: 'u1' }]);
  });

  it('holds back entries until every list has reached them, without doubles', () => {
    const a = stream(['a', 'c', 'e'], false);
    const b = stream(['a', 'b'], false);
    expect(show([a, b]).sort()).toEqual(['a', 'b']);
    expect(nextToLoad([a, b])).toEqual([1]);
    expect(show([a, { ...b, done: true }]).sort()).toEqual(['a', 'b', 'c', 'e']);
    expect(nextToLoad([{ ...a, done: true }, { ...b, done: true }])).toEqual([]);
    expect(show([a, stream([], false)])).toEqual([]);
    expect(nextToLoad([a, stream([], false)])).toEqual([1]);
  });

  it('filters by person, type and date', () => {
    const list: HistoryStream = {
      source: { visibility: 'team' },
      lastId: null,
      done: true,
      list: [entry('a'), entry('b', { actorUid: 'u2' }), entry('c', { itemType: 'meeting' }), entry('d', { createdAt: NOW - 3 * 86_400_000 })],
    };
    expect(show([list], { person: 'u2' })).toEqual(['b']);
    expect(show([list], { type: 'meeting' })).toEqual(['c']);
    expect(show([list], {}, 'team', historyFrom('today', NOW, KL))).toEqual(['a', 'b', 'c']);
    expect(show([list], {}, 'team', historyFrom('days7', NOW, KL))).toHaveLength(4);
  });

  it('keeps private items and personal reordering out of the team history', () => {
    const list = { ...stream([], true), list: [entry('a', { visibility: 'private' }), entry('b', { action: 'reorder' }), entry('c', { action: 'reorder', actorUid: 'u2' })] };
    expect(show([list])).toEqual([]);
    expect(show([list], {}, 'mine')).toEqual(['a', 'b']);
  });

  it('works out date starts in the organisation time zone and stops once past them', () => {
    expect(historyFrom('any', NOW, KL)).toBeNull();
    expect(historyFrom('today', NOW, KL)).toBe(kl('2026-12-21', '00:00'));
    expect(historyFrom('days7', NOW, KL)).toBe(kl('2026-12-15', '00:00'));
    expect(historyFrom('days30', NOW, KL)).toBe(kl('2026-11-22', '00:00'));
    expect(timeOfActivityId(activityDocId(NOW))).toBe(NOW);
    expect(passedStart(activityDocId(NOW - 5 * 86_400_000), NOW)).toBe(true);
    expect(passedStart(activityDocId(NOW), NOW)).toBe(false);
    expect(passedStart('AbCdEf', NOW)).toBe(false);
  });

  it('groups entries under their day', () => {
    const days = groupByDay([entry('a'), entry('b'), entry('c', { createdAt: kl('2026-12-20', '10:00') })], NOW, KL);
    expect(days.map((d) => [d.key, d.entries.length])).toEqual([['2026-12-21', 2], ['2026-12-20', 1]]);
    expect(days.map((d) => d.title)).toEqual(['Today', 'Yesterday']);
  });
});
