import { useEffect, useMemo, useState } from 'react';

import { listenToClosedDeals, listenToNewDeals } from '@/features/deals/api';
import type { Deal } from '@/features/deals/logic';
import { listenToDoneTeamItems } from '@/features/items/api';
import { dateKey, type Item } from '@/features/items/logic';
import type { Member, Organisation } from '@/features/organisation/model';
import { seesAllSales } from '@/features/sales/visibility';
import { monthRange } from '@/lib/month';

import { paceOf, progressOf, scoreOf, type MonthData, type Overall, type Progress, type Targets } from './logic';
import { listenToTargets } from './api';

type Loaded = { key: string; closed: Deal[] | null; created: Deal[] | null; done: Item[] | null; targets: Targets[] | null; error: boolean };
const NOTHING: Loaded = { key: '', closed: null, created: null, done: null, targets: null, error: false };

export type PersonKpis = { progress: Progress; saved: Targets | null; overall: Overall };

export function useKpis({ org, uid, member, month, now }: { org: Organisation; uid: string; member: Member; month: string; now: number }) {
  const { id: orgId, timeZone } = org;
  const seesAll = seesAllSales(org, member.permission);
  const onlyUid = seesAll ? null : uid;
  const today = dateKey(now, timeZone);
  const live = month >= today.slice(0, 7);
  const key = [orgId, onlyUid, month, timeZone, live].join('|');
  const [state, setState] = useState<Loaded>(NOTHING);

  useEffect(() => {
    const { start, end } = monthRange(month, timeZone);
    const range = { start, end: live ? null : end };
    const put = (part: Partial<Loaded>) => setState((s) => ({ ...(s.key === key ? s : { ...NOTHING, key }), ...part }));
    const fail = () => put({ error: true });
    const stops = [
      listenToClosedDeals(orgId, onlyUid, range, (closed) => put({ closed }), fail),
      listenToNewDeals(orgId, onlyUid, range, (created) => put({ created }), fail),
      listenToDoneTeamItems(orgId, { start, end }, (done) => put({ done }), fail),
      listenToTargets(orgId, month, onlyUid, (targets) => put({ targets }), fail),
    ];
    return () => stops.forEach((stop) => stop());
  }, [key, orgId, onlyUid, month, timeZone, live]);

  const { closed, created, done, targets, error } = state.key === key ? state : NOTHING;
  const data = useMemo<MonthData | null>(
    () => (closed && created && done && targets ? { month, timeZone, closed, created, done } : null),
    [closed, created, done, targets, month, timeZone],
  );
  const pace = paceOf(month, today, org.workingHours.days);

  const personOf = (person: string): PersonKpis | null => {
    if (!data) return null;
    const progress = progressOf(person, data);
    const saved = targets?.find((t) => t.uid === person) ?? null;
    return { progress, saved, overall: scoreOf(progress, saved?.targets ?? null, pace) };
  };

  return { ready: data != null, error, seesAll, thisMonth: today.slice(0, 7), data, targets: targets ?? [], personOf };
}
