import AsyncStorage from '@react-native-async-storage/async-storage';

import { deleteItem, loadItem } from '@/features/items/api';
import type { Item } from '@/features/items/logic';

import { usePendingDelete } from '../pendingDelete';

jest.mock('@/features/items/api', () => ({ deleteItem: jest.fn(() => Promise.resolve()), loadItem: jest.fn(() => Promise.resolve(null)) }));

const entry = { item: { id: 'i1', title: 'Private plan' } as Item, orgId: 'org1', actorUid: 'u1' };

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  usePendingDelete.getState().reset();
});
afterEach(() => jest.useRealTimers());

it('finishes a waiting delete straight away, for example before signing out', async () => {
  usePendingDelete.getState().schedule(entry);
  await usePendingDelete.getState().finish();
  expect(deleteItem).toHaveBeenCalledWith('org1', entry.item, 'u1');
  expect(usePendingDelete.getState().pending).toBeNull();
});

it('does not hold up signing out when there is no connection', async () => {
  jest.mocked(deleteItem).mockReturnValueOnce(new Promise(() => undefined));
  usePendingDelete.getState().schedule(entry);
  const finished = usePendingDelete.getState().finish();
  await jest.advanceTimersByTimeAsync(3000);
  await expect(finished).resolves.toBeUndefined();
});

it('leaves nothing for the next person', async () => {
  usePendingDelete.getState().schedule(entry);
  usePendingDelete.getState().reset();
  await jest.advanceTimersByTimeAsync(10_000);
  expect(deleteItem).not.toHaveBeenCalled();
  expect(usePendingDelete.getState()).toMatchObject({ pending: null, error: null });
});

it('finishes a delete after the page was reloaded, for the same person only', async () => {
  jest.mocked(loadItem).mockResolvedValue(entry.item);
  usePendingDelete.getState().schedule(entry);
  usePendingDelete.getState().reset();
  await usePendingDelete.getState().resume('org1', 'u2');
  expect(deleteItem).not.toHaveBeenCalled();
  await usePendingDelete.getState().resume('org1', 'u1');
  expect(deleteItem).toHaveBeenCalledWith('org1', entry.item, 'u1');
});

it('forgets a delete that was undone', async () => {
  usePendingDelete.getState().schedule(entry);
  usePendingDelete.getState().undo();
  expect(await AsyncStorage.getItem('kitadesk-pending-delete')).toBeNull();
});
