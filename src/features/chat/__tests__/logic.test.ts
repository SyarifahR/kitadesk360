import type { Member } from '@/features/organisation/model';

import {
  addOlder,
  badgeText,
  channelIdOf,
  directConversations,
  directId,
  mergeMessages,
  newCountFrom,
  peopleToMessage,
  previewOf,
  receiptOf,
  threadRows,
  unreadOf,
  type ChatChannel,
  type ChatMessage,
} from '../logic';
import { parseChannel, parseMessage, parseRead } from '../model';

const TZ = 'Asia/Kuala_Lumpur';
const NOW = Date.parse('2026-12-24T04:00:00Z');
const MINUTE = 60000;
const DAY = 86400000;

const channel = (extra: Partial<ChatChannel> = {}): ChatChannel => ({
  id: 'team',
  kind: 'team',
  memberUids: [],
  count: 5,
  lastText: 'Hello there',
  lastAuthorUid: 'ali',
  lastAt: NOW,
  createdAt: NOW - DAY,
  reads: {},
  ...extra,
});

const message = (id: string, createdAt: number | null, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  authorUid: 'ali',
  text: id,
  mentions: [],
  edited: false,
  deleted: false,
  createdAt,
  ...extra,
});

const person = (uid: string, fullName: string): Member => ({
  uid,
  fullName,
  username: uid,
  jobTitle: 'Sales Executive',
  jobTitleOther: null,
  permission: 'member',
  photo: null,
});

const stamp = (ms: number) => ({ toMillis: () => ms });

describe('conversation ids', () => {
  it('gives both people the same conversation', () => {
    expect(directId('mei', 'ali')).toBe('dm_ali_mei');
    expect(directId('ali', 'mei')).toBe('dm_ali_mei');
    expect(channelIdOf('team', 'mei')).toBe('team');
    expect(channelIdOf('ali', 'mei')).toBe('dm_ali_mei');
  });
});

describe('unread counts', () => {
  it('counts what arrived since I last read', () => {
    expect(unreadOf(channel(), { count: 3, at: NOW }, 'mei')).toBe(2);
    expect(unreadOf(channel(), { count: 5, at: NOW }, 'mei')).toBe(0);
    expect(unreadOf(channel(), null, 'mei')).toBe(5);
    expect(unreadOf(null, null, 'mei')).toBe(0);
  });

  it('never counts a conversation where I wrote last', () => {
    expect(unreadOf(channel({ lastAuthorUid: 'mei' }), { count: 1, at: NOW }, 'mei')).toBe(0);
  });

  it('starts at zero in the team channel for someone who joined after it began', () => {
    expect(unreadOf(channel(), null, 'mei', NOW)).toBe(0);
    expect(unreadOf(channel(), null, 'mei', NOW - 2 * DAY)).toBe(5);
    expect(unreadOf(channel({ kind: 'dm' }), null, 'mei', NOW)).toBe(5);
  });

  it('keeps the badge short', () => {
    expect(badgeText(7)).toBe('7');
    expect(badgeText(99)).toBe('99');
    expect(badgeText(100)).toBe('99+');
  });
});

describe('the chat list', () => {
  const byUid = new Map([['ali', person('ali', 'Ali Rahman')]]);
  const withAli = channel({ id: 'dm_ali_mei', kind: 'dm', memberUids: ['ali', 'mei'], lastAt: NOW - DAY, reads: { mei: { count: 4, at: NOW } } });
  const withSiti = channel({ id: 'dm_mei_siti', kind: 'dm', memberUids: ['mei', 'siti'], lastAt: NOW, lastAuthorUid: 'mei' });

  it('shows who wrote last', () => {
    expect(previewOf(channel(), 'mei', byUid)).toBe('Ali: Hello there');
    expect(previewOf(channel({ lastAuthorUid: 'gone' }), 'mei', byUid)).toBe('Former member: Hello there');
    expect(previewOf(channel({ lastText: 'a\n\nb' }), 'ali', byUid)).toBe('You: a b');
    expect(previewOf(withAli, 'mei', byUid)).toBe('Hello there');
    expect(previewOf(channel({ kind: 'dm', lastText: '' }), 'mei', byUid)).toBe('Message deleted');
  });

  it('puts the latest conversation first with its unread count', () => {
    expect(directConversations([withAli, withSiti], 'mei').map((c) => [c.key, c.unread])).toEqual([
      ['siti', 0],
      ['ali', 1],
    ]);
  });

  it('offers only people without a conversation yet', () => {
    const members = [person('mei', 'Mei'), person('ali', 'Ali'), person('lead', 'Lee')];
    expect(peopleToMessage(members, [withAli], 'mei').map((m) => m.uid)).toEqual(['lead']);
  });
});

describe('messages', () => {
  it('keeps older messages when new ones arrive, and lets the live copy win', () => {
    const known = [message('c', 3), message('b', 2), message('a', 1)];
    const merged = mergeMessages(known, [message('d', null), message('c', 3, { text: 'edited' }), message('b', 2)]);
    expect(merged.map((m) => m.id)).toEqual(['d', 'c', 'b', 'a']);
    expect(merged[1].text).toBe('edited');
  });

  it('drops a message that was never saved', () => {
    expect(mergeMessages([message('failed', null), message('a', 1)], [message('a', 1)]).map((m) => m.id)).toEqual(['a']);
  });

  it('starts again when there is a gap after being away', () => {
    expect(mergeMessages([message('a', 1)], [message('z', 99), message('y', 98)]).map((m) => m.id)).toEqual(['z', 'y']);
  });

  it('adds an older page without repeating any', () => {
    expect(addOlder([message('c', 3), message('b', 2)], [message('b', 2), message('a', 1)]).map((m) => m.id)).toEqual(['c', 'b', 'a']);
  });

  it('adds a line for each day and one above the new messages', () => {
    const list = [message('d', NOW), message('c', NOW - MINUTE), message('b', NOW - 2 * MINUTE, { authorUid: 'mei' }), message('a', NOW - DAY)];
    const rows = threadRows(list, 1, TZ, NOW);
    expect(rows.map((r) => (r.type === 'message' ? `${r.message.id}${r.first ? '*' : ''}` : r.type === 'day' ? r.label : 'new'))).toEqual([
      'd*',
      'new',
      'c*',
      'b*',
      'Today',
      'a*',
      'Yesterday',
    ]);
    expect(threadRows([list[0], list[1]], 0, TZ, NOW).map((r) => r.type === 'message' && r.first)).toEqual([false, true, false]);
  });

  it('keeps the new messages line in place while more arrive', () => {
    const list = [message('e', 5), message('d', 4), message('c', 3), message('b', 2)];
    expect(newCountFrom(list, { newestId: 'd', unread: 2 })).toBe(3);
    expect(newCountFrom(list, { newestId: 'd', unread: 0 })).toBe(0);
    expect(newCountFrom(list, { newestId: 'gone', unread: 2 })).toBe(0);
    expect(newCountFrom(list, null)).toBe(0);
  });

  it('shows Seen only after the other person read my latest message', () => {
    const list = [message('b', 100, { authorUid: 'mei' }), message('a', 50)];
    expect(receiptOf(list, 'mei', { count: 2, at: 150 }, 2)).toEqual({ id: 'b', label: 'Seen' });
    expect(receiptOf(list, 'mei', { count: 1, at: 150 }, 2)).toEqual({ id: 'b', label: 'Sent' });
    expect(receiptOf(list, 'mei', { count: 2, at: 60 }, 2)).toEqual({ id: 'b', label: 'Sent' });
    expect(receiptOf(list, 'mei', null, 2)).toEqual({ id: 'b', label: 'Sent' });
    expect(receiptOf(list, 'ali', null, 2)).toBeNull();
    expect(receiptOf([message('c', null, { authorUid: 'mei' })], 'mei', null, 3)).toBeNull();
  });
});

describe('saved chat data', () => {
  it('reads a conversation and skips broken ones', () => {
    const parsed = parseChannel('dm_ali_mei', {
      kind: 'dm',
      memberUids: ['ali', 'mei'],
      count: 2,
      lastText: 'Hi',
      lastAuthorUid: 'ali',
      lastAt: stamp(9),
      createdAt: stamp(1),
      reads: { mei: { count: 1, at: stamp(5) }, ali: 'broken' },
    });
    expect(parsed).toEqual({
      id: 'dm_ali_mei',
      kind: 'dm',
      memberUids: ['ali', 'mei'],
      count: 2,
      lastText: 'Hi',
      lastAuthorUid: 'ali',
      lastAt: 9,
      createdAt: 1,
      reads: { mei: { count: 1, at: 5 } },
    });
    expect(parseChannel('x', { kind: 'group', count: 1 })).toBeNull();
    expect(parseChannel('x', undefined)).toBeNull();
  });

  it('reads messages and read marks', () => {
    expect(parseMessage('m', { authorUid: 'ali', text: 'Hi', mentions: ['mei', 4], createdAt: null })).toEqual({
      id: 'm',
      authorUid: 'ali',
      text: 'Hi',
      mentions: ['mei'],
      edited: false,
      deleted: false,
      createdAt: null,
    });
    expect(parseMessage('m', { text: 'Hi' })).toBeNull();
    expect(parseRead({ count: 3, at: null })).toEqual({ count: 3, at: null });
    expect(parseRead(undefined)).toBeNull();
  });
});
