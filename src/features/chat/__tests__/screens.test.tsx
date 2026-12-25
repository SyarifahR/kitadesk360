import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { pushBroadcast } from '@/features/notifications/api';
import { useChat } from '@/store/chat';
import { useSession } from '@/store/session';

import { deleteMessage, editMessage, listenToMessages, loadOlderMessages, markRead, sendMessage } from '../api';
import type { ChatChannel, ChatMessage } from '../logic';
import { ChatListScreen } from '../screens/ChatListScreen';
import { ConversationScreen } from '../screens/ConversationScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useIsFocused: jest.fn(() => true),
  useLocalSearchParams: jest.fn(),
}));
jest.mock('../api', () => ({
  listenToMessages: jest.fn(),
  loadOlderMessages: jest.fn(),
  markRead: jest.fn(() => Promise.resolve()),
  sendMessage: jest.fn(() => Promise.resolve()),
  editMessage: jest.fn(() => Promise.resolve()),
  deleteMessage: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/notifications/api', () => ({ pushBroadcast: jest.fn(() => Promise.resolve()) }));
jest.mock('@/features/organisation/useMembers', () => {
  const person = (uid: string, fullName: string, username: string) => ({
    uid,
    fullName,
    username,
    jobTitle: 'Sales Executive',
    jobTitleOther: null,
    permission: 'member',
    photo: null,
  });
  const members = [person('mei', 'Mei Tan', 'mei'), person('ali', 'Ali Rahman', 'ali'), person('siti', 'Siti Noor', 'siti')];
  const state = { members, byUid: new Map(members.map((m) => [m.uid, m])), error: false };
  return { useMembers: () => state };
});

const NOW = Date.now();
const team: ChatChannel = {
  id: 'team',
  kind: 'team',
  memberUids: [],
  count: 3,
  lastText: 'Lunch?',
  lastAuthorUid: 'ali',
  lastAt: NOW,
  createdAt: NOW - 1000,
  reads: {},
};
const dm: ChatChannel = { ...team, id: 'dm_ali_mei', kind: 'dm', memberUids: ['ali', 'mei'], count: 2, lastText: 'See you', lastAuthorUid: 'mei' };
const message = (id: string, authorUid: string, text: string, at: number): ChatMessage => ({
  id,
  authorUid,
  text,
  mentions: [],
  edited: false,
  deleted: false,
  createdAt: at,
});

function live(messages: ChatMessage[], full = false) {
  jest.mocked(listenToMessages).mockImplementation((_o, _c, onChange) => {
    onChange(messages, full);
    return jest.fn();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'team' });
  useSession.setState({
    user: { uid: 'mei', email: 'mei@x.test', emailVerified: true },
    org: {
      id: 'org1',
      name: 'Acme',
      ownerUid: 'siti',
      joinCode: 'KD-7F3K9Q',
      timeZone: 'Asia/Kuala_Lumpur',
      currency: 'MYR',
      workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
      salesVisibility: 'team',
      commissionRate: 0, leaderboard: false,
    },
    member: null,
  });
  useChat.setState({ team, teamRead: { count: 1, at: NOW }, direct: [dm], error: false });
});

describe('ChatListScreen', () => {
  it('shows the team channel, my conversations and everyone else', async () => {
    await render(<ChatListScreen />);
    expect(screen.getByRole('button', { name: /^Team channel, 2 unread\. Ali: Lunch\?/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Ali Rahman\. You: See you/ })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^Siti Noor/ }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/chat/[id]', params: { id: 'siti' } });
  });

  it('invites the team to start when nothing was written yet', async () => {
    useChat.setState({ team: null, teamRead: null, direct: [] });
    await render(<ChatListScreen />);
    expect(screen.getByText('Everyone in Acme. Say hello!')).toBeTruthy();
    expect(screen.queryByText('Direct messages')).toBeNull();
  });

  it('says so when chats cannot load', async () => {
    useChat.setState({ team: undefined, direct: undefined, error: true });
    await render(<ChatListScreen />);
    expect(screen.getByText(/Could not load your chats/)).toBeTruthy();
  });
});

describe('ConversationScreen', () => {
  it('shows team messages, marks where the new ones start and marks them read', async () => {
    live([message('m3', 'ali', 'Lunch?', NOW), message('m2', 'ali', 'Hi @mei', NOW - 1), message('m1', 'mei', 'Morning', NOW - 2)]);
    await render(<ConversationScreen />);
    expect(screen.getByText('Acme · 3 people')).toBeTruthy();
    expect(screen.getByText('New messages')).toBeTruthy();
    expect(screen.getAllByText('Ali Rahman')).toHaveLength(1);
    expect(markRead).toHaveBeenCalledWith('org1', 'team', 'mei', 3);
    expect(markRead).toHaveBeenCalledTimes(1);
  });

  it('sends a message with its mentions and clears the box', async () => {
    live([message('m3', 'ali', 'Lunch?', NOW)]);
    await render(<ConversationScreen />);
    const box = screen.getByLabelText('Write a message');
    await fireEvent.changeText(box, 'Yes @al');
    await fireEvent.press(screen.getByRole('button', { name: 'Mention Ali Rahman' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Send message' }));
    expect(sendMessage).toHaveBeenCalledWith({
      orgId: 'org1',
      channelId: 'team',
      memberUids: ['mei', 'team'],
      uid: 'mei',
      text: 'Yes @ali ',
      mentions: ['ali'],
      started: true,
    });
    expect(pushBroadcast).toHaveBeenCalledWith('org1', expect.objectContaining({ topic: 'teamChat', toUids: ['ali', 'siti'], mentions: ['ali'], chat: 'team' }));
    expect(screen.getByLabelText('Write a message').props.value).toBe('');
  });

  it('gives the words back when sending fails', async () => {
    live([]);
    jest.mocked(sendMessage).mockRejectedValueOnce(new Error('offline'));
    await render(<ConversationScreen />);
    await fireEvent.changeText(screen.getByLabelText('Write a message'), 'Hello');
    await fireEvent.press(screen.getByRole('button', { name: 'Send message' }));
    await waitFor(() => expect(screen.getByLabelText('Write a message').props.value).toBe('Hello'));
  });

  it('starts a direct message and shows Seen once it was read', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'ali' });
    live([message('m2', 'mei', 'See you', NOW)]);
    await render(<ConversationScreen />);
    expect(listenToMessages).toHaveBeenCalledWith('org1', 'dm_ali_mei', expect.any(Function), expect.any(Function));
    expect(screen.getByText('Sent')).toBeTruthy();
    await act(async () => useChat.setState({ direct: [{ ...dm, reads: { ali: { count: 2, at: NOW + 5 } } }] }));
    expect(screen.getByText('Seen')).toBeTruthy();
  });

  it('lets me edit and delete only my own messages', async () => {
    live([message('m3', 'ali', 'Lunch?', NOW), message('m2', 'mei', 'Morning', NOW - 1)]);
    await render(<ConversationScreen />);
    expect(screen.queryByRole('button', { name: /Lunch\?/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: /Morning/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit message' }));
    await fireEvent.changeText(screen.getByLabelText('Write a message'), 'Good morning');
    await fireEvent.press(screen.getByRole('button', { name: 'Save edit' }));
    const change = { orgId: 'org1', channelId: 'team', messageId: 'm2', isLast: false };
    expect(editMessage).toHaveBeenCalledWith(change, 'Good morning', []);
    await fireEvent.press(screen.getByRole('button', { name: /Morning/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete message' }));
    expect(deleteMessage).toHaveBeenCalledWith(change);
  });

  it('loads older messages at the top', async () => {
    live([message('m9', 'ali', 'Latest', NOW)], true);
    jest.mocked(loadOlderMessages).mockResolvedValue({ messages: [message('m1', 'ali', 'Oldest', NOW - 50)], more: false });
    await render(<ConversationScreen />);
    await act(async () => {
      screen.getByLabelText('Messages').props.onEndReached?.();
    });
    await waitFor(() => expect(loadOlderMessages).toHaveBeenCalledWith('org1', 'team', NOW));
  });

  it('does not open a conversation with myself', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'mei' });
    live([]);
    await render(<ConversationScreen />);
    expect(screen.queryByLabelText('Write a message')).toBeNull();
  });

  it('keeps old messages readable but closes writing when someone left', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'gone' });
    live([message('m1', 'gone', 'Bye', NOW)]);
    await render(<ConversationScreen />);
    expect(screen.getByText('Bye')).toBeTruthy();
    expect(screen.getByText('This person is no longer in the team.')).toBeTruthy();
    expect(screen.queryByLabelText('Write a message')).toBeNull();
  });
});
