import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { deleteNotices, listenToAllMyNotices, markNoticesRead } from '../api';
import { NoticesDrawer } from '../components/NoticesDrawer';
import type { Notice } from '../model';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/organisation/useMembers', () => ({
  useMembers: () => ({ members: [], byUid: new Map([['u2', { uid: 'u2', fullName: 'Ben Lim', photo: null }]]), error: false }),
}));
jest.mock('../api', () => ({
  listenToAllMyNotices: jest.fn(),
  markNoticesRead: jest.fn(() => Promise.resolve()),
  deleteNotices: jest.fn(() => Promise.resolve()),
}));

const NOW = Date.parse('2026-12-20T02:00:00Z');
const notices: Notice[] = [
  { id: 'n1', kind: 'mention', fromUid: 'u2', itemId: 'i1', itemTitle: 'Visit ABC', commentId: 'c1', text: 'Can you check?', read: false, createdAt: NOW - 60000 },
  { id: 'n2', kind: 'accepted', fromUid: 'u2', itemId: 'i2', itemTitle: 'Quote', commentId: null, text: '', read: true, createdAt: NOW - 86400000 },
];

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  jest.mocked(listenToAllMyNotices).mockImplementation((_o, _u, onChange) => {
    onChange(notices);
    return jest.fn();
  });
});

afterEach(() => jest.useRealTimers());

function show(onClose = jest.fn()) {
  return render(<NoticesDrawer visible orgId="org1" uid="u1" timeZone="Asia/Kuala_Lumpur" now={NOW} onClose={onClose} />);
}

describe('NoticesDrawer', () => {
  it('lists notices with a small date and time, newest first', async () => {
    await show();
    expect(screen.getByText('Notifications')).toBeTruthy();
    expect(screen.getByText('Today, 9:59 AM')).toBeTruthy();
    expect(screen.getByText('Yesterday, 10:00 AM')).toBeTruthy();
    expect(screen.getByText('“Can you check?”')).toBeTruthy();
  });

  it('marks unread notices read when it closes', async () => {
    const onClose = jest.fn();
    await show(onClose);
    await fireEvent.press(screen.getByRole('button', { name: 'Close notifications' }));
    expect(markNoticesRead).toHaveBeenCalledWith('org1', ['n1']);
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('opens a comment notice at that comment', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Open Visit ABC' }));
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(router.push).toHaveBeenCalledWith({ pathname: '/item/[id]', params: { id: 'i1', comment: 'c1' } });
  });

  it('opens other notices at the top of the item', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Open Quote' }));
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(router.push).toHaveBeenCalledWith({ pathname: '/item/[id]', params: { id: 'i2' } });
  });

  it('clears every notice', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear all' }));
    expect(deleteNotices).toHaveBeenCalledWith('org1', ['n1', 'n2']);
    expect(listenToAllMyNotices).toHaveBeenCalledTimes(1);
    expect(screen.getByText('No notifications.')).toBeTruthy();
  });
});
