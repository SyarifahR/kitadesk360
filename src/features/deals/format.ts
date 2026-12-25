import { format } from 'date-fns';

import { dateKey } from '@/features/items/logic';

import { isClosed, stageLabels, type Deal } from './logic';

export function shortDate(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  return format(new Date(year, month - 1, date), 'd MMM yyyy');
}

export function dealDate(deal: Pick<Deal, 'stage' | 'closedAt' | 'expectedOn'>, timeZone: string): string | null {
  if (isClosed(deal.stage)) return deal.closedAt != null ? `${stageLabels[deal.stage]} ${shortDate(dateKey(deal.closedAt, timeZone))}` : null;
  return deal.expectedOn ? `Expected ${shortDate(deal.expectedOn)}` : null;
}
