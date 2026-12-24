import { openedFrom } from '@/features/notifications/logic';

import { itemLink } from '../logic';
import { commentNoticeId, parseNotice } from '../model';

const data = { kind: 'comment', fromUid: 'u2', itemId: 'i1', itemTitle: 'Visit ABC', text: 'Hi' };

it('remembers which comment a notice is about', () => {
  expect(parseNotice(commentNoticeId('c1', 'x9'), data)?.commentId).toBe('c1');
  expect(parseNotice(commentNoticeId('c1', 'x9'), { ...data, kind: 'mention' })?.commentId).toBe('c1');
});

it('opens older comment notices at the latest comment, and other notices at the top', () => {
  expect(parseNotice('old', data)?.commentId).toBe('latest');
  expect(parseNotice('old', { ...data, kind: 'accepted' })?.commentId).toBeNull();
});

it('builds a link with the comment only when there is one', () => {
  expect(itemLink('i1', 'c1').params).toEqual({ id: 'i1', comment: 'c1' });
  expect(itemLink('i1', null).params).toEqual({ id: 'i1' });
});

it('reads the comment from a tapped phone notification', () => {
  expect(openedFrom({ itemId: 'i1', topic: 'mention', commentId: 'c1' })).toEqual({ itemId: 'i1', comment: 'c1' });
  expect(openedFrom({ itemId: 'i1', topic: 'comment' })).toEqual({ itemId: 'i1', comment: 'latest' });
  expect(openedFrom({ itemId: 'i1', topic: 'timeChange' })).toEqual({ itemId: 'i1', comment: null });
  expect(openedFrom({ itemId: 'i1' })).toEqual({ itemId: 'i1', comment: null });
  expect(openedFrom(undefined)).toBeNull();
});
