import type { Member } from '@/features/organisation/model';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';

import { acceptItem, setMyDone, setMyRank, updateItem } from './api';
import { canSetStatus, describeChanges, hasChanges, itemFieldsOf, rescheduledFields, type Item, type ItemStatus, type Schedule } from './logic';
import { sortOrderForMove } from './ranking';

export function useItemActions(byUid: Map<string, Member>) {
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  const schedule = usePendingDelete((s) => s.schedule);

  const nameOf = (u: string) => (u === uid ? 'you' : (byUid.get(u)?.fullName ?? 'someone'));

  const setStatus = async (item: Item, status: ItemStatus) => {
    if (!org || !uid || item.status === status) return;
    const before = itemFieldsOf(item);
    const after = { ...before, status };
    await updateItem(org.id, item, after, uid, describeChanges(before, after, nameOf, org.timeZone));
  };

  const reschedule = async (item: Item, schedule: Schedule) => {
    if (!org || !uid) return;
    const before = itemFieldsOf(item);
    const after = rescheduledFields(item, schedule, org.timeZone);
    if (!hasChanges(before, after)) return;
    await updateItem(org.id, item, after, uid, describeChanges(before, after, nameOf, org.timeZone), org.timeZone);
  };

  const move = async (list: Item[], from: number, to: number) => {
    if (!org || !uid) return;
    const value = sortOrderForMove(list, from, to);
    if (value == null) return;
    const summary = to <= 0 ? 'Moved to the top of their priority list' : `Moved to number ${to + 1} in their priority list`;
    await setMyRank(org.id, list[from], uid, value, summary);
  };

  const setRank = async (item: Item, value: number | null) => {
    if (!org || !uid) return;
    await setMyRank(org.id, item, uid, value, 'Moved in their priority list');
  };

  const resetRank = async (item: Item) => {
    if (!org || !uid) return;
    await setMyRank(org.id, item, uid, null, 'Priority ranking reset');
  };

  const tickMine = async (item: Item, done: boolean) => {
    if (!org || !uid) return;
    await setMyDone(org.id, item, uid, done);
  };

  const toggleDone = async (item: Item) => {
    if (!uid) return;
    if (canSetStatus(item, uid)) await setStatus(item, item.status === 'done' ? 'todo' : 'done');
    else await tickMine(item, !item.doneUids.includes(uid));
  };

  const accept = async (item: Item) => {
    if (!org || !uid) return;
    await acceptItem(org.id, item, uid);
  };

  const remove = (item: Item) => {
    if (!org || !uid) return;
    schedule({ item, orgId: org.id, actorUid: uid });
  };

  return { setStatus, reschedule, move, setRank, resetRank, accept, tickMine, toggleDone, remove };
}
