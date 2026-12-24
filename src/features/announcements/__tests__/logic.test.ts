import { authorName, canDeletePost, canEditPost, canPost, countNew, homePosts, isNew, nextPage, pageAt, postedAt, validatePost, type Announcement } from '../logic';
import { parseAnnouncement, parseReadAt } from '../model';

const KL = 'Asia/Kuala_Lumpur';
const NOW = new Date('2026-12-24T15:40:00+08:00').getTime();
const DAY = 86_400_000;
const at = (ms: number) => ({ toMillis: () => ms });
const post = (id: string, patch: Partial<Announcement> = {}): Announcement => ({
  id,
  authorUid: 'boss',
  title: 'Office closed',
  text: 'On Friday',
  createdAt: NOW,
  edited: false,
  ...patch,
});

describe('who can do what', () => {
  it('lets the Owner and Leaders post, the writer edit, and the writer or the Owner delete', () => {
    expect([canPost('owner'), canPost('manager'), canPost('member'), canPost(null)]).toEqual([true, true, false, false]);
    const mine = post('a', { authorUid: 'lead' });
    expect([canEditPost(mine, 'lead', 'manager'), canEditPost(mine, 'boss', 'owner'), canEditPost(mine, 'lead', 'member')]).toEqual([true, false, false]);
    expect([canDeletePost(mine, 'lead', 'manager'), canDeletePost(mine, 'boss', 'owner'), canDeletePost(mine, 'lead2', 'manager')]).toEqual([true, true, false]);
  });
});

describe('what is new', () => {
  it('counts what others posted since I last looked', () => {
    const posts = [post('a'), post('b', { createdAt: NOW - DAY }), post('c', { authorUid: 'me' }), post('d', { createdAt: null })];
    expect(countNew(posts, { uid: 'me', readAt: null })).toBe(2);
    expect(countNew(posts, { uid: 'me', readAt: NOW - 1 })).toBe(1);
    expect(countNew(posts, { uid: 'me', readAt: NOW })).toBe(0);
  });

  it('says nothing is new while loading, or from before I joined', () => {
    expect(isNew(post('a'), { uid: 'me', readAt: undefined })).toBe(false);
    expect(isNew(post('a'), { uid: 'me', readAt: null, joinedAt: NOW + 1 })).toBe(false);
  });
});

describe('Home', () => {
  it('shows up to five from the last two weeks, and older ones only when unread', () => {
    const old = post('old', { createdAt: NOW - 20 * DAY });
    const ids = (list: Announcement[]) => list.map((p) => p.id);
    expect(ids(homePosts(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => post(id)), { uid: 'me', readAt: NOW }, NOW))).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(homePosts([old], { uid: 'me', readAt: NOW }, NOW)).toEqual([]);
    expect(ids(homePosts([old], { uid: 'me', readAt: null }, NOW))).toEqual(['old']);
  });

  it('flips forward and starts again after the last one', () => {
    expect([nextPage(0, 3), nextPage(2, 3), nextPage(0, 1)]).toEqual([1, 0, 0]);
    expect([pageAt(0, 300, 3), pageAt(310, 300, 3), pageAt(9999, 300, 3), pageAt(50, 0, 3)]).toEqual([0, 1, 2, 0]);
  });

  it('writes the time in the organisation time zone', () => {
    expect(postedAt(post('a'), KL, NOW)).toBe('Today, 3:40 PM');
    expect(postedAt(post('a', { createdAt: null }), KL, NOW)).toBe('Today, 3:40 PM');
  });
});

it('names the writer once the team has loaded', () => {
  expect(authorName(new Map(), 'boss')).toBe('');
  expect(authorName(new Map([['me', { fullName: 'Me' }]]), 'boss')).toBe('Former member');
  expect(authorName(new Map([['boss', { fullName: 'Nadia' }]]), 'boss')).toBe('Nadia');
});

it('asks for a title and a message', () => {
  expect(validatePost(' ', '')).toEqual({ title: expect.any(String), text: expect.any(String) });
  expect(validatePost('Hi', 'There')).toEqual({});
});

it('reads saved announcements and ignores broken ones', () => {
  expect(parseAnnouncement('a', { authorUid: 'boss', title: 'T', text: 'X', createdAt: at(5), editedAt: at(6) })).toEqual({
    id: 'a',
    authorUid: 'boss',
    title: 'T',
    text: 'X',
    createdAt: 5,
    edited: true,
  });
  expect(parseAnnouncement('a', { title: 'T' })).toBeNull();
  expect([parseReadAt(undefined), parseReadAt({ at: at(7) })]).toEqual([null, 7]);
});
