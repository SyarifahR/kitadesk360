import type { Deal } from '@/features/deals/logic';
import type { Item } from '@/features/items/logic';
import type { Numbers } from '@/features/kpi/logic';
import type { Member, Organisation } from '@/features/organisation/model';

import type { MonthRecords, Source } from '../src/source';

export const at = (text: string) => Date.parse(`${text}:00+08:00`);
export const NOW = at('2026-12-16T10:00');

export const org: Organisation = {
  id: 'org',
  name: 'Suria Office Solutions',
  ownerUid: 'nadia',
  joinCode: 'KD-7F3K9Q',
  timeZone: 'Asia/Kuala_Lumpur',
  currency: 'MYR',
  workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
  salesVisibility: 'team',
  commissionRate: 2.5,
  leaderboard: false,
};

const member = (uid: string, fullName: string, permission: Member['permission']): Member => ({
  uid,
  fullName,
  username: `${uid}_demo`,
  jobTitle: 'Sales Executive',
  jobTitleOther: null,
  permission,
  photo: null,
});

export const members = [
  member('nadia', 'Nadia Rahman', 'owner'),
  member('daniel', 'Daniel Lim', 'manager'),
  member('aisyah', 'Aisyah Karim', 'member'),
  member('arjun', 'Arjun Nair', 'member'),
];

export function item(id: string, changes: Partial<Item> = {}): Item {
  const picUid = changes.picUid ?? 'aisyah';
  const assigneeUids = changes.assigneeUids ?? [picUid];
  return {
    id,
    type: 'task',
    title: id,
    notes: '',
    priority: 'medium',
    status: 'todo',
    startAt: at('2026-12-17T12:00'),
    endAt: null,
    picUid,
    assigneeUids,
    visibility: 'team',
    viewerUids: assigneeUids,
    declinedUids: [],
    acceptedUids: assigneeUids,
    doneUids: [],
    rankBy: {},
    clientId: null,
    clientName: null,
    clientPhone: null,
    location: null,
    sortOrder: 0,
    createdBy: 'daniel',
    demo: false,
    legacy: false,
    schemaVersion: 4,
    ...changes,
  };
}

export function deal(id: string, changes: Partial<Deal> = {}): Deal {
  return {
    id,
    name: id,
    clientId: null,
    clientName: null,
    value: 1_000_000,
    stage: 'lead',
    expectedOn: null,
    ownerUid: 'aisyah',
    notes: '',
    closedAt: null,
    createdBy: 'aisyah',
    createdAt: at('2026-12-02T09:00'),
    ...changes,
  };
}

export const goals = (changes: Partial<Numbers>): Numbers => ({ revenue: 0, deals: 0, leads: 0, meetings: 0, followUps: 0, ...changes });

type Fake = { items?: Item[]; deals?: Deal[]; months?: Record<string, Partial<MonthRecords>> };

export function fakeSource({ items = [], deals = [], months = {} }: Fake = {}): Source {
  return {
    team: async () => ({ org, me: members[1], members }),
    openItems: async () => items,
    openDeals: async () => deals,
    month: async (month) => ({ closed: [], created: [], done: [], targets: [], ...months[month] }),
  };
}
