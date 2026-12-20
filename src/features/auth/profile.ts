import { isValidPhoto, JOB_TITLES, type JobTitle } from './logic';

export const USER_SCHEMA_VERSION = 1;

export type UserProfile = {
  uid: string;
  fullName: string;
  username: string;
  email: string;
  jobTitle: JobTitle;
  jobTitleOther: string | null;
  orgId: string | null;
  pendingOrgId: string | null;
  photo: string | null;
  schemaVersion: number;
};

function isJobTitle(value: unknown): value is JobTitle {
  return typeof value === 'string' && (JOB_TITLES as readonly string[]).includes(value);
}

export function parseUserProfile(uid: string, data: Record<string, unknown> | undefined): UserProfile | null {
  if (!data) return null;
  const { fullName, username, email, jobTitle, jobTitleOther, orgId, pendingOrgId, photo, schemaVersion } = data;
  if (typeof fullName !== 'string' || typeof username !== 'string' || typeof email !== 'string') return null;
  if (!isJobTitle(jobTitle)) return null;
  return {
    uid,
    fullName,
    username,
    email,
    jobTitle,
    jobTitleOther: typeof jobTitleOther === 'string' ? jobTitleOther : null,
    orgId: typeof orgId === 'string' && orgId.length > 0 ? orgId : null,
    pendingOrgId: typeof pendingOrgId === 'string' && pendingOrgId.length > 0 ? pendingOrgId : null,
    photo: isValidPhoto(photo) ? photo : null,
    schemaVersion: typeof schemaVersion === 'number' ? schemaVersion : USER_SCHEMA_VERSION,
  };
}
