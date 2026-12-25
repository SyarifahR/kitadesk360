import { isValidPhoto, JOB_TITLES, type JobTitle } from '@/features/auth/logic';

import { PERMISSIONS, type Permission } from './logic';

export const ORG_SCHEMA_VERSION = 1;

export type WorkingHours = { start: string; end: string; days: number[] };

export type SalesVisibility = 'team' | 'leaders';

export type Organisation = {
  id: string;
  name: string;
  ownerUid: string;
  joinCode: string;
  timeZone: string;
  currency: string;
  workingHours: WorkingHours;
  salesVisibility: SalesVisibility;
  commissionRate: number;
  leaderboard: boolean;
};

export type Member = {
  uid: string;
  fullName: string;
  username: string;
  jobTitle: JobTitle;
  jobTitleOther: string | null;
  permission: Permission;
  photo: string | null;
  joinedAt?: number | null;
};

export type JoinRequestStatus = 'pending' | 'approved' | 'rejected';

export type JoinRequest = {
  uid: string;
  fullName: string;
  username: string;
  jobTitle: JobTitle;
  jobTitleOther: string | null;
  orgName: string;
  status: JoinRequestStatus;
};

type Data = Record<string, unknown> | undefined;

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function millis(value: unknown): number | null {
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') return value.toMillis() as number;
  return null;
}

function isJobTitle(value: unknown): value is JobTitle {
  return isString(value) && (JOB_TITLES as readonly string[]).includes(value);
}

function isPermission(value: unknown): value is Permission {
  return isString(value) && (PERMISSIONS as readonly string[]).includes(value);
}

function parseWorkingHours(value: unknown): WorkingHours {
  const fallback = { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] };
  if (!value || typeof value !== 'object') return fallback;
  const { start, end, days } = value as Record<string, unknown>;
  return {
    start: isString(start) ? start : fallback.start,
    end: isString(end) ? end : fallback.end,
    days: Array.isArray(days) ? days.filter((d): d is number => typeof d === 'number') : fallback.days,
  };
}

export function parseOrganisation(id: string, data: Data): Organisation | null {
  if (!data) return null;
  const { name, ownerUid, joinCode, timeZone, currency, workingHours } = data;
  if (!isString(name) || !isString(ownerUid) || !isString(joinCode)) return null;
  return {
    id,
    name,
    ownerUid,
    joinCode,
    timeZone: isString(timeZone) ? timeZone : 'Asia/Kuala_Lumpur',
    currency: isString(currency) ? currency : 'MYR',
    workingHours: parseWorkingHours(workingHours),
    salesVisibility: data.salesVisibility === 'leaders' ? 'leaders' : 'team',
    commissionRate: typeof data.commissionRate === 'number' && data.commissionRate > 0 ? Math.min(100, data.commissionRate) : 0,
    leaderboard: data.leaderboard === true,
  };
}

function parsePerson(data: Data) {
  if (!data) return null;
  const { fullName, username, jobTitle, jobTitleOther } = data;
  if (!isString(fullName) || !isString(username) || !isJobTitle(jobTitle)) return null;
  return { fullName, username, jobTitle, jobTitleOther: isString(jobTitleOther) ? jobTitleOther : null };
}

export function parseMember(uid: string, data: Data): Member | null {
  const person = parsePerson(data);
  if (!person || !isPermission(data?.permission)) return null;
  return {
    uid,
    ...person,
    permission: data.permission,
    photo: isValidPhoto(data.photo) ? data.photo : null,
    joinedAt: millis(data.joinedAt),
  };
}

export function parseJoinRequest(uid: string, data: Data): JoinRequest | null {
  const person = parsePerson(data);
  const status = data?.status;
  if (!person || (status !== 'pending' && status !== 'approved' && status !== 'rejected')) return null;
  return { uid, ...person, orgName: isString(data?.orgName) ? data.orgName : '', status };
}
