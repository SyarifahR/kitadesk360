import { activityDocId, agoLabel, recentActivity, type Activity } from '../logic';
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
