import type { Deal } from '@/features/deals/logic';
import type { Item } from '@/features/items/logic';
import type { Targets } from '@/features/kpi/logic';
import type { Member, Organisation } from '@/features/organisation/model';

export type Team = { org: Organisation; me: Member; members: Member[] };

export type MonthRecords = { closed: Deal[]; created: Deal[]; done: Item[]; targets: Targets[] };

export type Source = {
  team: () => Promise<Team>;
  openItems: () => Promise<Item[]>;
  openDeals: () => Promise<Deal[]>;
  month: (month: string) => Promise<MonthRecords>;
};
