import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { pushBroadcast } from '@/features/notifications/api';
import type { Member } from '@/features/organisation/model';
import { useAnnouncements } from '@/store/announcements';
import { useSession } from '@/store/session';

import { createAnnouncement, deleteAnnouncement, editAnnouncement, listenToAnnouncements, loadAnnouncement, markAnnouncementsRead } from '../api';
import { AnnouncementsCard } from '../components/AnnouncementsCard';
import type { Announcement } from '../logic';
import { AnnouncementFormScreen } from '../screens/AnnouncementFormScreen';
import { AnnouncementsScreen } from '../screens/AnnouncementsScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useIsFocused: jest.fn(() => true),
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('../api', () => ({
  listenToAnnouncements: jest.fn(),
  loadAnnouncement: jest.fn(),
  createAnnouncement: jest.fn(() => Promise.resolve()),
  editAnnouncement: jest.fn(() => Promise.resolve()),
  deleteAnnouncement: jest.fn(() => Promise.resolve()),
  markAnnouncementsRead: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/notifications/api', () => ({ pushBroadcast: jest.fn(() => Promise.resolve()) }));
jest.mock('@/features/organisation/useMembers', () => {
  const members = [
    { uid: 'boss', fullName: 'Nadia Rahman', permission: 'owner', photo: null },
    { uid: 'me', fullName: 'Aisyah Karim', permission: 'member', photo: null },
  ];
  const state = { members, byUid: new Map(members.map((m) => [m.uid, m])), error: false };
  return { useMembers: () => state };
});

const NOW = Date.now();
const post: Announcement = { id: 'a1', authorUid: 'boss', title: 'Office closed', text: 'On Friday', createdAt: NOW - 1000, edited: false };
const person = (uid: string, permission: Member['permission']) => ({ uid, permission, fullName: uid }) as Member;

function signIn(uid: string, permission: Member['permission']) {
  useSession.setState({
    user: { uid, email: `${uid}@x.test`, emailVerified: true },
    org: { id: 'org1', name: 'Acme', timeZone: 'Asia/Kuala_Lumpur' } as never,
    member: person(uid, permission),
  });
}

function saved(posts: Announcement[], full = false) {
  jest.mocked(listenToAnnouncements).mockImplementation((_o, _c, onChange) => {
    onChange(posts, full);
    return jest.fn();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  useAnnouncements.setState({ posts: [post], readAt: null });
  saved([post]);
  signIn('me', 'member');
});

describe('AnnouncementsScreen', () => {
  it('lets a Member read, marks it as read once, and offers no changes', async () => {
    await render(<AnnouncementsScreen />);
    expect(screen.getByText('Office closed')).toBeTruthy();
    expect(screen.getByText('New')).toBeTruthy();
    expect(markAnnouncementsRead).toHaveBeenCalledTimes(1);
    await act(async () => useAnnouncements.setState({ readAt: NOW }));
    expect(screen.getByText('New')).toBeTruthy();
    expect(markAnnouncementsRead).toHaveBeenCalledTimes(1);
    for (const name of ['New announcement', 'Edit', 'Delete']) expect(screen.queryByRole('button', { name })).toBeNull();
  });

  it('asks before the Owner deletes for everyone', async () => {
    signIn('boss', 'owner');
    await render(<AnnouncementsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(deleteAnnouncement).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(deleteAnnouncement).toHaveBeenCalledWith('org1', 'a1');
  });

  it('loads older ones on request', async () => {
    saved([post], true);
    await render(<AnnouncementsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Show older announcements' }));
    expect(jest.mocked(listenToAnnouncements).mock.calls.at(-1)![1]).toBe(20);
  });
});

describe('AnnouncementFormScreen', () => {
  it('posts to the team and tells everyone else', async () => {
    signIn('boss', 'owner');
    await render(<AnnouncementFormScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Post to the team' }));
    expect(createAnnouncement).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Hi ');
    await fireEvent.changeText(screen.getByLabelText('Message'), 'All');
    await fireEvent.press(screen.getByRole('button', { name: 'Post to the team' }));
    expect(createAnnouncement).toHaveBeenCalledWith('org1', 'boss', 'Hi ', 'All');
    expect(pushBroadcast).toHaveBeenCalledWith('org1', { topic: 'announcement', toUids: ['me'], mentions: [], title: 'Hi', text: 'All' });
    expect(router.back).toHaveBeenCalled();
  });

  it('edits without telling everyone again', async () => {
    signIn('boss', 'owner');
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'a1' });
    jest.mocked(loadAnnouncement).mockResolvedValue(post);
    await render(<AnnouncementFormScreen />);
    await fireEvent.changeText(await screen.findByLabelText('Title'), 'Office open');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(editAnnouncement).toHaveBeenCalledWith('org1', 'a1', 'Office open', 'On Friday');
    expect(pushBroadcast).not.toHaveBeenCalled();
  });

  it('is closed to Members', async () => {
    await render(<AnnouncementFormScreen />);
    expect(screen.getByText('You cannot change this')).toBeTruthy();
    expect(screen.queryByLabelText('Title')).toBeNull();
  });
});

describe('AnnouncementsCard', () => {
  const card = (permission: Member['permission']) => (
    <AnnouncementsCard member={person('me', permission)} byUid={new Map([['boss', person('boss', 'owner')]])} now={NOW} timeZone="Asia/Kuala_Lumpur" />
  );

  it('shows the news and opens the board', async () => {
    await render(card('member'));
    await fireEvent.press(screen.getByRole('button', { name: /^New announcement: Office closed/ }));
    expect(router.push).toHaveBeenCalledWith('/announcements');
  });

  it('shows one at a time, with a button for the next one only when there are several', async () => {
    const { rerender } = await render(card('member'));
    expect(screen.queryByRole('button', { name: /^Next announcement/ })).toBeNull();
    useAnnouncements.setState({ posts: [post, { ...post, id: 'a2', title: 'New catalogue' }] });
    await rerender(card('member'));
    expect(screen.getByRole('button', { name: 'Next announcement. Showing 1 of 2' })).toBeTruthy();
    const list = screen.getByLabelText('Latest announcements');
    await fireEvent(list, 'layout', { nativeEvent: { layout: { width: 300 } } });
    await fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: 300, y: 0 } } });
    expect(screen.getByRole('button', { name: 'Next announcement. Showing 2 of 2' })).toBeTruthy();
  });

  it('stays hidden from Members when there is nothing, and invites Leaders to post', async () => {
    useAnnouncements.setState({ posts: [] });
    const { rerender } = await render(card('member'));
    expect(screen.queryByText('Announcements')).toBeNull();
    await rerender(card('manager'));
    expect(screen.getByRole('button', { name: 'Post one' })).toBeTruthy();
  });
});
