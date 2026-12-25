import type { Permission } from '@/features/organisation/logic';
import type { Organisation } from '@/features/organisation/model';

export function leads(permission: Permission | null): boolean {
  return permission === 'owner' || permission === 'manager';
}

export function seesAllSales(org: Pick<Organisation, 'salesVisibility'>, permission: Permission | null): boolean {
  return org.salesVisibility === 'team' || leads(permission);
}
