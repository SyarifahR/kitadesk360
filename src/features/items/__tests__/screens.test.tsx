import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { listenToMembers } from '@/features/organisation/api';
import type { Member, Organisation } from '@/features/organisation/model';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';

import { createItem, deleteItem, listenToItem, listenToOpenItems, updateItem } from '../api';
import type { Item } from '../logic';
import { ItemDetailScreen } from '../screens/ItemDetailScreen';
import { ItemFormScreen } from '../screens/ItemFormScreen';
import { groupOpenItems, ItemsScreen } from '../screens/ItemsScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: jest.fn(() => ({})),
}));

jest.mock('@/features/organisation/api', () => ({
  listenToMembers: jest.fn(() => jest.fn()),
}));

jest.mock('../api', () => ({
  createItem: jest.fn(() => Promise.resolve('new1')),
  updateItem: jest.fn(() => Promise.resolve()),
  deleteItem: jest.fn(() => Promise.resolve()),
  listenToItem: jest.fn(() => jest.fn()),
  listenToOpenItems: jest.fn(() => jest.fn()),
  listenToRecentlyClosed: jest.fn(() => jest.fn()),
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
  assigneeUid: 'u1',
  createdBy: 'u1',
  attendeeUids: [],
  clientName: 'Encik Ali',
  clientPhone: '012-345 6789',
  location: 'PJ',
  reminderOffsets: [30],
  sortOrder: 1,
  demo: false,
};

function signInAs(uid: string, permission: Member['permission']) {
  useSession.setState({
    user: { uid, email: `${uid}@example.com`, emailVerified: true },
    org,
    member: team.find((m) => m.uid === uid) ? { ...team.find((m) => m.uid === uid)!, permission } : person(uid, 'X', permission),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  jest.mocked(listenToMembers).mockImplementation((_org, onChange) => {
    onChange(team);
    return jest.fn();
  });
  usePendingDelete.setState({ pending: null, error: null });
});

describe('groupOpenItems', () => {
  it('puts overdue items first, then one section per day', () => {
    const overdue = { ...item, id: 'o', startAt: NOW - 7200000, endAt: NOW - 3600000 };
    const later = { ...item, id: 'l', startAt: NOW + 3 * 86400000, endAt: null, type: 'task' as const };
    const sections = groupOpenItems([later, item, overdue], KL, NOW);
    expect(sections.map((s) => [s.title, s.items.map((i) => i.id)])).toEqual([
      ['Overdue', ['o']],
      ['Tomorrow', ['i1']],
      ['Wed 23 Dec', ['l']],
    ]);
  });
});

describe('ItemFormScreen', () => {
  it('needs a title before saving', async () => {
    signInAs('u1', 'member');
    await render(<ItemFormScreen mode="new" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Give it a short title.')).toBeTruthy();
    expect(createItem).not.toHaveBeenCalled();
  });

  it('creates a task for yourself and opens it', async () => {
    signInAs('u1', 'member');
    await render(<ItemFormScreen mode="new" />);
    expect(screen.getByText('Managers can assign items to other people.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Send quotation');
    await fireEvent.press(screen.getByRole('button', { name: 'Priority: Urgent' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(createItem).toHaveBeenCalledWith(
      'org1',
      expect.objectContaining({ type: 'task', title: 'Send quotation', priority: 'urgent', assigneeUid: 'u1', endAt: null }),
      'u1',
    );
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/item/[id]', params: { id: 'new1' } });
  });

  it('shows client fields for appointments and attendees for meetings', async () => {
    signInAs('u0', 'owner');
    await render(<ItemFormScreen mode="new" />);
    expect(screen.queryByLabelText('Client phone')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Type: Appointment' }));
    expect(screen.getByLabelText('Client phone')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Type: Meeting' }));
    expect(screen.queryByLabelText('Client phone')).toBeNull();
    expect(screen.getByRole('button', { name: 'Attendee: Ben Lim' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^For: / })).toBeTruthy();
  });

  it('saves an edit with a history summary', async () => {
    signInAs('u1', 'member');
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'i1' });
    jest.mocked(listenToItem).mockImplementation((_o, _i, onChange) => {
      onChange(item, false);
      return jest.fn();
    });
    await render(<ItemFormScreen mode="edit" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Status: In progress' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(updateItem).toHaveBeenCalledWith(
      'org1',
      'i1',
      expect.objectContaining({ status: 'in_progress', title: 'Demo with ABC' }),
      'u1',
      { action: 'status', summary: 'Status To do → In progress' },
    );
  });

  it('refuses to edit someone else’s item as a member', async () => {
    signInAs('u2', 'member');
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'i1' });
    jest.mocked(listenToItem).mockImplementation((_o, _i, onChange) => {
      onChange(item, false);
      return jest.fn();
    });
    await render(<ItemFormScreen mode="edit" />);
    expect(screen.getByText("You can't edit this item")).toBeTruthy();
  });
});

describe('ItemDetailScreen', () => {
  beforeEach(() => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'i1' });
    jest.mocked(listenToItem).mockImplementation((_o, _i, onChange) => {
      onChange(item, false);
      return jest.fn();
    });
  });

  it('shows the item with call and WhatsApp buttons', async () => {
    signInAs('u1', 'member');
    await render(<ItemDetailScreen />);
    expect(screen.getByRole('header', { name: 'Demo with ABC' })).toBeTruthy();
    expect(screen.getByText('Encik Ali')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Call' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'WhatsApp' })).toBeTruthy();
    expect(screen.getByText('Aina Rahman (you)')).toBeTruthy();
  });

  it('marks the item done', async () => {
    signInAs('u1', 'member');
    await render(<ItemDetailScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Mark Done' }));
    expect(updateItem).toHaveBeenCalledWith('org1', 'i1', expect.objectContaining({ status: 'done' }), 'u1', {
      action: 'status',
      summary: 'Status To do → Done',
    });
    expect(await screen.findByText('Marked done.')).toBeTruthy();
  });

  it('deletes with a few seconds to undo', async () => {
    jest.useFakeTimers();
    try {
      signInAs('u1', 'member');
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

  it('hides editing from members who do not own the item', async () => {
    signInAs('u2', 'member');
    await render(<ItemDetailScreen />);
    expect(screen.queryByRole('button', { name: 'Edit item' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete item' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mark Done' })).toBeNull();
  });
});

describe('ItemsScreen', () => {
  it('lists my open items and hides one waiting to be deleted', async () => {
    signInAs('u1', 'member');
    jest.mocked(listenToOpenItems).mockImplementation((_o, _a, onChange) => {
      onChange([item, { ...item, id: 'i2', title: 'Second' }]);
      return jest.fn();
    });
    usePendingDelete.setState({ pending: { item: { ...item, id: 'i2' }, orgId: 'org1', actorUid: 'u1' } });
    await render(<ItemsScreen />);
    expect(listenToOpenItems).toHaveBeenCalledWith('org1', 'u1', expect.any(Function), expect.any(Function));
    expect(screen.getByRole('button', { name: /Appointment: Demo with ABC/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Second/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Team' }));
    expect(listenToOpenItems).toHaveBeenLastCalledWith('org1', null, expect.any(Function), expect.any(Function));
  });

  it('offers to add the first item', async () => {
    signInAs('u1', 'member');
    jest.mocked(listenToOpenItems).mockImplementation((_o, _a, onChange) => {
      onChange([]);
      return jest.fn();
    });
    await render(<ItemsScreen />);
    await fireEvent.press(screen.getAllByRole('button', { name: 'New item' })[0]);
    expect(router.push).toHaveBeenCalledWith('/item/new');
  });
});
