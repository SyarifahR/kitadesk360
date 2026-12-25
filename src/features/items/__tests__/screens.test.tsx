import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { router, useLocalSearchParams } from 'expo-router';

import { createClient, listenToClient, listenToClients, loadClient } from '@/features/clients/api';
import type { Client } from '@/features/clients/logic';
import { listenToMembers } from '@/features/organisation/api';
import type { Member, Organisation } from '@/features/organisation/model';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';

import {
  acceptItem,
  addComment,
  createItem,
  deleteComment,
  editComment,
  keepItemNoticesRead,
  listenToComments,
  setMyDone,
  setMyReminders,
  deleteItem,
  listenToItem,
  listenToOpenItems,
  setMyRanks,
  updateItem,
} from '../api';
import { RANK_BASE } from '../ranking';
import type { Item } from '../logic';
import { ItemDetailScreen } from '../screens/ItemDetailScreen';
import { ItemFormScreen } from '../screens/ItemFormScreen';
import { ItemsScreen } from '../screens/ItemsScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: jest.fn(() => ({})),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

jest.mock('@/features/organisation/api', () => ({
  listenToMembers: jest.fn(() => jest.fn()),
}));

jest.mock('@/features/clients/api', () => ({
  listenToClients: jest.fn(),
  listenToClient: jest.fn(() => jest.fn()),
  loadClient: jest.fn(),
  createClient: jest.fn(() => Promise.resolve('c9')),
}));

jest.mock('../api', () => ({
  createItem: jest.fn(() => Promise.resolve('new1')),
  updateItem: jest.fn(() => Promise.resolve()),
  deleteItem: jest.fn(() => Promise.resolve()),
  keepItemNoticesRead: jest.fn(() => jest.fn()),
  listenToItem: jest.fn(() => jest.fn()),
  listenToOpenItems: jest.fn(() => jest.fn()),
  listenToClosedItems: jest.fn(() => jest.fn()),
  upgradeLegacyItems: jest.fn(() => Promise.resolve(0)),
  upgradeItems: jest.fn(() => Promise.resolve(0)),
  setMyDone: jest.fn(() => Promise.resolve()),
  setMyReminders: jest.fn(() => Promise.resolve()),
  listenToMyReminders: jest.fn(() => jest.fn()),
  editComment: jest.fn(() => Promise.resolve()),
  deleteComment: jest.fn(() => Promise.resolve()),
  declineItem: jest.fn(() => Promise.resolve()),
  acceptItem: jest.fn(() => Promise.resolve()),
  setMyRanks: jest.fn(() => Promise.resolve()),
  addComment: jest.fn(() => Promise.resolve()),
  listenToComments: jest.fn(() => jest.fn()),
}));

const KL = 'Asia/Kuala_Lumpur';
const NOW = new Date('2026-12-20T02:10:00Z').getTime();

const org: Organisation = {
  id: 'org1',
  name: 'Acme Sales',
  ownerUid: 'u0',
  joinCode: 'KD-7F3K9Q',
  timeZone: KL,
  currency: 'MYR',
  workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
  salesVisibility: 'team',
  commissionRate: 0, leaderboard: false,
};

function person(uid: string, fullName: string, permission: Member['permission']): Member {
  return { uid, fullName, username: uid, jobTitle: 'Sales Executive', jobTitleOther: null, permission, photo: null };
}

const team = [person('u0', 'Hana Ismail', 'owner'), person('u1', 'Aina Rahman', 'member'), person('u2', 'Ben Lim', 'member')];

const item: Item = {
  id: 'i1',
  type: 'appointment',
  title: 'Demo with ABC',
  notes: 'Bring brochure',
  priority: 'high',
  status: 'todo',
  startAt: NOW + 86400000,
  endAt: NOW + 86400000 + 3600000,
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

const assigned: Item = { ...item, id: 'i2', title: 'Visit Syarikat XYZ', createdBy: 'u0', assigneeUids: ['u1', 'u2'], viewerUids: ['u0', 'u1', 'u2'] };

function signInAs(uid: string, permission: Member['permission']) {
  useSession.setState({
    user: { uid, email: `${uid}@example.com`, emailVerified: true },
    org,
    member: team.find((m) => m.uid === uid) ? { ...team.find((m) => m.uid === uid)!, permission } : person(uid, 'X', permission),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  jest.mocked(listenToMembers).mockImplementation((_org, onChange) => {
    onChange(team);
    return jest.fn();
  });
  usePendingDelete.setState({ pending: null, error: null });
});

function showItem(value: Item) {
  jest.mocked(useLocalSearchParams).mockReturnValue({ id: value.id });
  jest.mocked(listenToItem).mockImplementation((_o, _i, onChange) => {
    onChange(value, false);
    return jest.fn();
  });
}

describe('ItemFormScreen', () => {
  it('needs a title before saving', async () => {
    signInAs('u1', 'member');
    await render(<ItemFormScreen mode="new" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Give it a short title.')).toBeTruthy();
    expect(createItem).not.toHaveBeenCalled();
  });

  it('creates a team task for yourself and opens it', async () => {
    signInAs('u1', 'member');
    await render(<ItemFormScreen mode="new" />);
    expect(screen.getByText('Leaders can make someone else the PIC.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Send quotation');
    await fireEvent.press(screen.getByRole('button', { name: 'Priority: Urgent' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(createItem).toHaveBeenCalledWith(
      'org1',
      expect.objectContaining({
        type: 'task',
        title: 'Send quotation',
        priority: 'urgent',
        picUid: 'u1',
        assigneeUids: ['u1'],
        acceptedUids: ['u1'],
        visibility: 'team',
        viewerUids: ['u1'],
        endAt: null,
      }),
      'u1',
    );
    expect(setMyReminders).toHaveBeenCalledWith('u1', 'org1', 'new1', [0]);
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/item/[id]', params: { id: 'new1' } });
  });

  it('lets a manager choose a PIC and the people involved', async () => {
    signInAs('u0', 'owner');
    await render(<ItemFormScreen mode="new" />);
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Prepare tender');
    await fireEvent.press(screen.getByRole('button', { name: /^PIC \(person in charge\): / }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Ben Lim' }));
    await fireEvent.press(screen.getByRole('button', { name: /^People involved: / }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Aina Rahman' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Visible to: Chosen people' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(createItem).toHaveBeenCalledWith(
      'org1',
      expect.objectContaining({
        picUid: 'u2',
        assigneeUids: ['u2', 'u1'],
        acceptedUids: [],
        visibility: 'people',
        viewerUids: ['u0', 'u2', 'u1'],
      }),
      'u0',
    );
    expect(setMyReminders).not.toHaveBeenCalled();
  });

  it('keeps a private item to yourself', async () => {
    signInAs('u0', 'owner');
    await render(<ItemFormScreen mode="new" />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Visible to: Only me' }));
    expect(screen.queryByRole('button', { name: /^Assigned to: / })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Personal note');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(createItem).toHaveBeenCalledWith(
      'org1',
      expect.objectContaining({ assigneeUids: ['u0'], visibility: 'private', viewerUids: ['u0'] }),
      'u0',
    );
  });

  it('offers a client for tasks and appointments, not for meetings', async () => {
    signInAs('u0', 'owner');
    await render(<ItemFormScreen mode="new" />);
    expect(screen.getByRole('button', { name: 'Client: none chosen' })).toBeTruthy();
    expect(screen.queryByLabelText('Location')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Type: Appointment' }));
    expect(screen.getByRole('button', { name: 'Client: none chosen' })).toBeTruthy();
    expect(screen.getByLabelText('Location')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Type: Meeting' }));
    expect(screen.queryByRole('button', { name: 'Client: none chosen' })).toBeNull();
    expect(screen.getByRole('button', { name: /^People involved: / })).toBeTruthy();
  });

  it('saves an edit with a history summary', async () => {
    signInAs('u1', 'member');
    showItem(item);
    await render(<ItemFormScreen mode="edit" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Status: In progress' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(updateItem).toHaveBeenCalledWith(
      'org1',
      item,
      expect.objectContaining({ status: 'in_progress', title: 'Demo with ABC' }),
      'u1',
      { action: 'status', summary: 'Status To do → In progress' },
      KL,
    );
  });

  it('keeps the time of an item when the Owner changes the time zone while the form is open', async () => {
    signInAs('u1', 'member');
    showItem(item);
    await render(<ItemFormScreen mode="edit" />);
    await fireEvent.changeText(screen.getByLabelText('Notes'), 'New note');
    await act(async () => useSession.setState({ org: { ...org, timeZone: 'Europe/London' } }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(jest.mocked(updateItem).mock.calls[0][2]).toMatchObject({ notes: 'New note', startAt: item.startAt, endAt: item.endAt });
  });

  it('makes a Leader who becomes a Member the PIC of the item they are adding', async () => {
    signInAs('u1', 'manager');
    await render(<ItemFormScreen mode="new" />);
    await fireEvent.press(screen.getByRole('button', { name: /^PIC/ }));
    await fireEvent.press(screen.getAllByRole('radio', { name: team.find((m) => m.uid !== 'u1')!.fullName })[0]);
    await act(async () => signInAs('u1', 'member'));
    expect(await screen.findByText(/Only Leaders can choose another PIC/)).toBeTruthy();
    expect(screen.getByText('You')).toBeTruthy();
  });

  it('keeps the status the PIC saved while the creator had the form open', async () => {
    signInAs('u0', 'owner');
    showItem(assigned);
    let send: (next: typeof assigned) => void = () => undefined;
    jest.mocked(listenToItem).mockImplementation((_o, _i, onChange) => {
      send = (next) => onChange(next, false);
      send(assigned);
      return jest.fn();
    });
    await render(<ItemFormScreen mode="edit" />);
    await fireEvent.changeText(screen.getByLabelText('Title'), 'New title');
    const done = { ...assigned, status: 'done' as const, priority: 'urgent' as const };
    await act(async () => send(done));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(updateItem).toHaveBeenCalledWith('org1', done, expect.objectContaining({ title: 'New title', status: 'done', priority: 'urgent' }), 'u0', expect.anything(), KL);
  });

  it('lets the PIC edit details but not who is involved', async () => {
    signInAs('u1', 'member');
    const accepted = { ...assigned, acceptedUids: ['u1', 'u2'] };
    showItem(accepted);
    await render(<ItemFormScreen mode="edit" />);
    expect(screen.queryByRole('radio', { name: 'Visible to: Only me' })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Visit XYZ HQ');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(updateItem).toHaveBeenCalledWith(
      'org1',
      accepted,
      expect.objectContaining({
        title: 'Visit XYZ HQ',
        assigneeUids: ['u1', 'u2'],
        viewerUids: ['u0', 'u1', 'u2'],
        acceptedUids: ['u1', 'u2'],
        picUid: 'u1',
      }),
      'u1',
      expect.anything(),
      KL,
    );
  });

  it('does not let people involved edit the details', async () => {
    signInAs('u2', 'member');
    showItem({ ...assigned, acceptedUids: ['u1', 'u2'] });
    await render(<ItemFormScreen mode="edit" />);
    expect(screen.getByText("You can't edit this item")).toBeTruthy();
  });

  it('does not let someone edit before accepting', async () => {
    signInAs('u2', 'member');
    showItem(assigned);
    await render(<ItemFormScreen mode="edit" />);
    expect(screen.getByText("You can't edit this item")).toBeTruthy();
  });

  it('refuses edits from anyone not involved, even the owner', async () => {
    signInAs('u0', 'owner');
    showItem(item);
    await render(<ItemFormScreen mode="edit" />);
    expect(screen.getByText("You can't edit this item")).toBeTruthy();
  });
});

describe('ItemDetailScreen', () => {
  it('lets only the PIC change the status, and others tick their own part', async () => {
    signInAs('u2', 'member');
    const shared = { ...assigned, acceptedUids: ['u1', 'u2'] };
    showItem(shared);
    await render(<ItemDetailScreen />);
    expect(screen.getByText(/Only the PIC, Aina Rahman, can/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Status: To do' })).toBeDisabled();
    expect(screen.queryByLabelText('Done')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'My reminders: Off' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: '1 day before' }));
    expect(setMyReminders).toHaveBeenCalledWith('u2', 'org1', 'i2', [1440]);
    await fireEvent.press(screen.getByRole('button', { name: 'Mark my part done' }));
    expect(setMyDone).toHaveBeenCalledWith('org1', shared, 'u2', true);
  });

  it('shows the PIC who has ticked their part', async () => {
    signInAs('u1', 'member');
    showItem({ ...assigned, acceptedUids: ['u1', 'u2'], doneUids: ['u2'] });
    await render(<ItemDetailScreen />);
    expect(screen.getByRole('button', { name: 'Status: To do' })).toBeEnabled();
    expect(screen.getByLabelText('Done')).toBeTruthy();
    expect(screen.getByText('1 of 1 people involved ticked their part done.')).toBeTruthy();
  });

  it('suggests people to mention and only notifies them', async () => {
    signInAs('u1', 'member');
    showItem({ ...assigned, acceptedUids: ['u1', 'u2'] });
    await render(<ItemDetailScreen />);
    await fireEvent.changeText(screen.getByLabelText('Write a comment'), 'Please check @b');
    await fireEvent.press(screen.getByRole('button', { name: 'Mention Ben Lim' }));
    expect(screen.getByLabelText('Write a comment').props.value).toBe('Please check @u2 ');
    await fireEvent.press(screen.getByRole('button', { name: 'Send comment' }));
    expect(addComment).toHaveBeenCalledWith('org1', expect.objectContaining({ id: 'i2' }), 'u1', 'Please check @u2 ', ['u2']);
  });

  it('lets you edit or delete your own comment and keeps a trace', async () => {
    signInAs('u1', 'member');
    showItem({ ...assigned, acceptedUids: ['u1', 'u2'] });
    const mine = { id: 'c1', authorUid: 'u1', text: 'First draft', kind: 'comment' as const, mentions: [], edited: false, deleted: false, createdAt: NOW, editedAt: null };
    jest.mocked(listenToComments).mockImplementation((_o, _i, onChange) => {
      onChange([
        mine,
        { ...mine, id: 'c2', authorUid: 'u2', text: 'Noted', edited: true },
        { ...mine, id: 'c3', authorUid: 'u2', text: '', deleted: true },
      ]);
      return jest.fn();
    });
    await render(<ItemDetailScreen />);
    expect(screen.getByText('This message was deleted')).toBeTruthy();
    expect(screen.getByLabelText(/^Ben Lim, .*, edited: Noted$/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /^You, .*: First draft$/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit message' }));
    await fireEvent.changeText(screen.getByLabelText('Write a comment'), 'Final version');
    await fireEvent.press(screen.getByRole('button', { name: 'Save edit' }));
    expect(editComment).toHaveBeenCalledWith('org1', expect.objectContaining({ id: 'i2' }), mine, 'u1', 'Final version', []);
    await fireEvent.press(screen.getByRole('button', { name: /^You, .*: First draft$/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete message' }));
    expect(deleteComment).toHaveBeenCalledWith('org1', 'i2', mine);
  });

  it('counts new comments beside the title and jumps to them', async () => {
    signInAs('u1', 'member');
    showItem({ ...assigned, acceptedUids: ['u1', 'u2'] });
    jest.mocked(keepItemNoticesRead).mockImplementationOnce((_o, _u, _i, onNew) => {
      onNew(['c1', 'c2']);
      return jest.fn();
    });
    await render(<ItemDetailScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Go to comments, 2 new' }));
    expect(screen.getByRole('button', { name: 'Go to comments' })).toBeTruthy();
  });

  it('hides the comments button from people who are not involved', async () => {
    signInAs('u1', 'member');
    showItem({ ...assigned, createdBy: 'u0', picUid: 'u2', assigneeUids: ['u2'], acceptedUids: ['u2'], visibility: 'team' });
    await render(<ItemDetailScreen />);
    expect(screen.queryByRole('button', { name: /Go to comments/ })).toBeNull();
  });

  it('lets the assignee accept or send feedback first', async () => {
    signInAs('u2', 'member');
    showItem(assigned);
    await render(<ItemDetailScreen />);
    expect(screen.getByText('Waiting for you')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit item' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Status: To do' })).toBeDisabled();
    expect(screen.getByText(/Waiting to accept/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Send feedback' }));
    await fireEvent.changeText(screen.getByLabelText('Your feedback'), 'Can we move this to Thursday?');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    expect(addComment).toHaveBeenCalledWith('org1', assigned, 'u2', 'Can we move this to Thursday?', [], ['u0']);
    expect(acceptItem).not.toHaveBeenCalled();
    expect(await screen.findByText('Feedback sent. The task stays waiting until you accept it.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Accept' }));
    expect(acceptItem).toHaveBeenCalledWith('org1', assigned, 'u2');
  });

  it('shows the item with call and WhatsApp buttons', async () => {
    signInAs('u1', 'member');
    showItem(item);
    await render(<ItemDetailScreen />);
    expect(screen.getByRole('header', { name: 'Demo with ABC' })).toBeTruthy();
    expect(screen.getByText('Encik Ali')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Call' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'WhatsApp' })).toBeTruthy();
    expect(screen.getByText('Aina Rahman (you)')).toBeTruthy();
    expect(screen.getByText('Everyone in the team can see this')).toBeTruthy();
  });

  it('marks the item done', async () => {
    signInAs('u1', 'member');
    showItem(item);
    await render(<ItemDetailScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Status: To do' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(updateItem).toHaveBeenCalledWith('org1', item, expect.objectContaining({ status: 'done' }), 'u1', {
      action: 'status',
      summary: 'Status To do → Done',
    });
    expect(await screen.findByText('Marked done.')).toBeTruthy();
  });

  it('deletes with a few seconds to undo', async () => {
    jest.useFakeTimers();
    try {
      signInAs('u1', 'member');
      showItem(item);
      await render(<ItemDetailScreen />);
      await fireEvent.press(screen.getByRole('button', { name: 'Delete item' }));
      expect(router.replace).toHaveBeenCalledWith('/items');
      expect(usePendingDelete.getState().pending?.item.id).toBe('i1');
      expect(deleteItem).not.toHaveBeenCalled();
      await act(async () => {
        jest.advanceTimersByTime(5000);
      });
      expect(deleteItem).toHaveBeenCalledWith('org1', item, 'u1');
    } finally {
      jest.useRealTimers();
    }
  });

  it('hides editing from people not involved, including the owner', async () => {
    signInAs('u0', 'owner');
    showItem(item);
    await render(<ItemDetailScreen />);
    expect(screen.queryByRole('button', { name: 'Edit item' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete item' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mark Done' })).toBeNull();
  });

  it('keeps the item summary above the scrolling content', async () => {
    signInAs('u1', 'member');
    showItem(item);
    await render(<ItemDetailScreen />);
    await fireEvent.scroll(screen.getByTestId('screen-scroll'), { nativeEvent: { contentOffset: { y: 120 } } });
    expect(screen.getByRole('header', { name: 'Demo with ABC' })).toBeTruthy();
    expect(screen.getByText('Everyone in the team can see this')).toBeTruthy();
  });

  it('does not offer delete or decline to people involved', async () => {
    signInAs('u2', 'member');
    showItem(assigned);
    await render(<ItemDetailScreen />);
    expect(screen.queryByRole('button', { name: 'Delete item' })).toBeNull();
    expect(screen.queryByRole('button', { name: /decline/i })).toBeNull();
  });
});

describe('items left behind by a former member', () => {
  const left: Item = { ...assigned, createdBy: 'gone', viewerUids: ['gone', 'u1', 'u2'] };

  it('lets the Owner delete them and explains why', async () => {
    signInAs('u0', 'owner');
    showItem(left);
    await render(<ItemDetailScreen />);
    expect(screen.getByText(/no longer in the team/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete item' }));
    expect(usePendingDelete.getState().pending).toMatchObject({ orgId: 'org1', actorUid: 'u0' });
    await act(async () => usePendingDelete.getState().undo());
  });

  it('offers nothing to anyone else, or while the creator is still in the team', async () => {
    signInAs('u1', 'manager');
    showItem(left);
    const view = await render(<ItemDetailScreen />);
    expect(screen.queryByRole('button', { name: 'Delete item' })).toBeNull();
    await view.unmount();
    signInAs('u0', 'owner');
    showItem({ ...left, createdBy: 'u2' });
    await render(<ItemDetailScreen />);
    expect(screen.queryByRole('button', { name: 'Delete item' })).toBeNull();
  });
});

describe('ItemsScreen', () => {
  it('lists my open items and hides one waiting to be deleted', async () => {
    signInAs('u1', 'member');
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([item, { ...item, id: 'i3', title: 'Second' }, { ...assigned, assigneeUids: ['u2'], acceptedUids: ['u2'] }]);
      return jest.fn();
    });
    usePendingDelete.setState({ pending: { item: { ...item, id: 'i3' }, orgId: 'org1', actorUid: 'u1' } });
    await render(
      <GestureHandlerRootView>
        <ItemsScreen />
      </GestureHandlerRootView>,
    );
    expect(listenToOpenItems).toHaveBeenCalledWith('org1', 'u1', expect.any(Function), expect.any(Function));
    expect(screen.getByRole('button', { name: /Appointment: Demo with ABC/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Second/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Visit Syarikat XYZ/ })).toBeNull();
  });

  it('shows the date for overdue items in the date view', async () => {
    signInAs('u1', 'member');
    const late = { ...item, startAt: item.startAt - 3 * 24 * 3600000, endAt: (item.endAt as number) - 3 * 24 * 3600000 };
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([late]);
      return jest.fn();
    });
    await render(
      <GestureHandlerRootView>
        <ItemsScreen />
      </GestureHandlerRootView>,
    );
    const row = screen.getByRole('button', { name: /Appointment: Demo with ABC/ });
    expect(row.props.accessibilityLabel).toMatch(/Overdue/);
    expect(row.props.accessibilityLabel).not.toMatch(/\. \d{1,2}:\d{2} [AP]M –/);
  });

  it('groups the team view by person', async () => {
    signInAs('u1', 'member');
    jest.mocked(useLocalSearchParams).mockReturnValue({ scope: 'team' });
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([item, assigned]);
      return jest.fn();
    });
    await render(
      <GestureHandlerRootView>
        <ItemsScreen />
      </GestureHandlerRootView>,
    );
    expect(screen.getByText('Team tasks')).toBeTruthy();
    expect(screen.queryByRole('radio', { name: 'Priority list' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Aina Rahman (you), 2 items' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ben Lim, 1 item' })).toBeTruthy();
    expect(screen.getAllByText('Waiting for Ben Lim to accept').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Ben Lim, 1 item' }));
    expect(screen.getAllByRole('button', { name: /^Appointment: Visit Syarikat XYZ/ })).toHaveLength(1);
  });

  it('opens with the filter chosen on the dashboard', async () => {
    signInAs('u1', 'member');
    jest.mocked(useLocalSearchParams).mockReturnValue({ when: 'overdue', at: '1' });
    const late = { ...item, id: 'late', title: 'Late visit', startAt: NOW - 7200000, endAt: NOW - 3600000 };
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([item, late]);
      return jest.fn();
    });
    await render(<ItemsScreen />);
    expect(screen.getByRole('button', { name: 'When: Overdue' })).toBeTruthy();
    expect(screen.getByLabelText('Reorder Late visit')).toBeTruthy();
    expect(screen.queryByLabelText('Reorder Demo with ABC')).toBeNull();
  });

  it('ticks an item done from the list', async () => {
    signInAs('u1', 'member');
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([item]);
      return jest.fn();
    });
    await render(
      <GestureHandlerRootView>
        <ItemsScreen />
      </GestureHandlerRootView>,
    );
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark Demo with ABC done' }));
    expect(updateItem).toHaveBeenCalledWith('org1', item, expect.objectContaining({ status: 'done' }), 'u1', expect.anything());
  });

  it('ranks items and moves one to the top from its menu', async () => {
    signInAs('u1', 'member');
    const later = { ...item, id: 'i4', title: 'Low priority call', priority: 'low' as const };
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([later, item]);
      return jest.fn();
    });
    await render(<ItemsScreen />);
    const rows = screen.getAllByRole('button', { name: /^Appointment: / });
    expect(rows.map((r) => r.props.accessibilityLabel.split('.')[0])).toEqual([
      'Appointment: Demo with ABC',
      'Appointment: Low priority call',
    ]);
    expect(screen.getByLabelText('Reorder Low priority call')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'More actions for Low priority call' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Move to top' }));
    expect(setMyRanks).toHaveBeenCalledWith(
      'org1',
      [{ item: expect.objectContaining({ id: 'i4' }), value: expect.any(Number) }],
      'u1',
      'Moved to the top of their priority list',
    );
    expect(jest.mocked(setMyRanks).mock.calls[0][1][0].value).toBeGreaterThanOrEqual(RANK_BASE);
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('filters by type and time from two small dropdowns, with no layout switch', async () => {
    signInAs('u1', 'member');
    const meeting = { ...item, id: 'i7', title: 'Team huddle', type: 'meeting' as const };
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([item, meeting]);
      return jest.fn();
    });
    await render(<ItemsScreen />);
    expect(screen.queryByRole('radio', { name: 'Board view' })).toBeNull();
    expect(screen.getByLabelText('Reorder Team huddle')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Type: All types' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Meetings' }));
    expect(screen.getByRole('button', { name: /^Meeting: Team huddle/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Appointment: / })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'When: Any time' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Overdue' }));
    expect(screen.getByText('No items match these filters')).toBeTruthy();
  });

  it('only offers actions the person is allowed to take', async () => {
    signInAs('u2', 'member');
    jest.mocked(useLocalSearchParams).mockReturnValue({ scope: 'team' });
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([item]);
      return jest.fn();
    });
    await render(<ItemsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'More actions for Demo with ABC' }));
    expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('keeps new assignments waiting until the person accepts them', async () => {
    signInAs('u2', 'member');
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([assigned, { ...item, id: 'i5', title: 'My own call', createdBy: 'u2', assigneeUids: ['u2'], acceptedUids: ['u2'] }]);
      return jest.fn();
    });
    await render(<ItemsScreen />);
    expect(screen.getByText('Waiting for you (1)')).toBeTruthy();
    expect(screen.getByText('From Hana Ismail')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Appointment: / }).map((r) => r.props.accessibilityLabel.split('.')[0])).toEqual([
      'Appointment: Visit Syarikat XYZ',
      'Appointment: My own call',
    ]);
    expect(screen.queryByLabelText('Reorder Visit Syarikat XYZ')).toBeNull();
    expect(screen.getByLabelText('Reorder My own call')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'More actions for Visit Syarikat XYZ' }));
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Accept' }));
    expect(acceptItem).toHaveBeenCalledWith('org1', assigned, 'u2');
  });

  it('shows what you assigned that is still waiting', async () => {
    signInAs('u0', 'owner');
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([assigned]);
      return jest.fn();
    });
    await render(<ItemsScreen />);
    expect(screen.getByText('Sent by you, not yet accepted (1)')).toBeTruthy();
    expect(screen.getByText('Waiting for Ben Lim to accept')).toBeTruthy();
  });

  it('offers to add the first item', async () => {
    signInAs('u1', 'member');
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([]);
      return jest.fn();
    });
    await render(
      <GestureHandlerRootView>
        <ItemsScreen />
      </GestureHandlerRootView>,
    );
    await fireEvent.press(screen.getAllByRole('button', { name: 'New item' })[0]);
    expect(router.push).toHaveBeenCalledWith('/item/new');
  });
});

describe('clients in items', () => {
  const melati: Client = { id: 'c1', name: 'Dr Melati', company: 'Melati Clinic', phone: '012-000 0102', email: null, notes: '', createdBy: 'u0', createdAt: NOW };

  beforeEach(() => {
    signInAs('u1', 'member');
    jest.mocked(listenToClients).mockImplementation((_o, onChange) => {
      onChange([melati]);
      return jest.fn();
    });
  });

  const saveNew = async () => {
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Follow up');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    return jest.mocked(createItem).mock.calls[0][1];
  };

  it('picks a client from the list for a task', async () => {
    await render(<ItemFormScreen mode="new" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Client: none chosen' }));
    await fireEvent.changeText(screen.getByLabelText('Search or type a name'), 'clinic');
    await fireEvent.press(screen.getByRole('button', { name: /^Dr Melati, / }));
    expect(await saveNew()).toMatchObject({ clientId: 'c1', clientName: 'Dr Melati', clientPhone: '012-000 0102' });
  });

  it('adds a new client without leaving the form', async () => {
    await render(<ItemFormScreen mode="new" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Client: none chosen' }));
    await fireEvent.changeText(screen.getByLabelText('Search or type a name'), 'Encik Bayu');
    await fireEvent.press(screen.getByRole('button', { name: 'Add “Encik Bayu” to Clients' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add client' }));
    expect(createClient).toHaveBeenCalledWith('org1', 'u1', { name: 'Encik Bayu', company: null, phone: null, email: null, notes: '' });
    expect(await saveNew()).toMatchObject({ clientId: 'c9', clientName: 'Encik Bayu' });
  });

  it('can keep a name on one item only', async () => {
    await render(<ItemFormScreen mode="new" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Client: none chosen' }));
    await fireEvent.changeText(screen.getByLabelText('Search or type a name'), 'Secret');
    await fireEvent.press(screen.getByRole('button', { name: 'Use “Secret” on this item only' }));
    await fireEvent.changeText(screen.getByLabelText('Client phone'), '012-000 0000');
    expect(await saveNew()).toMatchObject({ clientId: null, clientName: 'Secret', clientPhone: '012-000 0000' });
    expect(createClient).not.toHaveBeenCalled();
  });

  it('starts with the client when opened from their page', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ type: 'appointment', client: 'c1' });
    jest.mocked(loadClient).mockResolvedValue(melati);
    await render(<ItemFormScreen mode="new" />);
    expect(await screen.findByRole('button', { name: 'Client: Dr Melati' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Remove client' }));
    expect(screen.getByRole('button', { name: 'Client: none chosen' })).toBeTruthy();
  });

  it('shows the latest client details on the item page', async () => {
    showItem({ ...item, clientId: 'c1', clientName: 'Old name' });
    jest.mocked(listenToClient).mockImplementation((_o, _i, onChange) => {
      onChange(melati);
      return jest.fn();
    });
    await render(<ItemDetailScreen />);
    expect(screen.getByText('012-000 0102')).toBeTruthy();
    expect(screen.queryByText('Old name')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Open client' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/client/[id]', params: { id: 'c1' } });
  });

  it('switches between my tasks and team tasks on one page', async () => {
    jest.mocked(listenToOpenItems).mockImplementation((_o, _u, onChange) => {
      onChange([item, assigned]);
      return jest.fn();
    });
    await render(
      <GestureHandlerRootView>
        <ItemsScreen />
      </GestureHandlerRootView>,
    );
    expect(screen.getByText('Tasks')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ben Lim, 1 item' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Team tasks' }));
    expect(screen.getByRole('button', { name: 'Ben Lim, 1 item' })).toBeTruthy();
  });
});
