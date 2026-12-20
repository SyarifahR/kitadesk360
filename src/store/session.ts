import { create } from 'zustand';

import type { AuthStatus, OrgStatus, ProfileDraft, ProfileErrors, ProfileStatus } from '@/features/auth/logic';
import type { UserProfile } from '@/features/auth/profile';
import type { Member, Organisation } from '@/features/organisation/model';

export type SessionUser = {
  uid: string;
  email: string | null;
  emailVerified: boolean;
};

export type PendingProfile = {
  draft: ProfileDraft;
  errors: ProfileErrors;
  message: string | null;
};

type SessionState = {
  authStatus: AuthStatus;
  user: SessionUser | null;
  profile: UserProfile | null;
  profileStatus: ProfileStatus;
  signingUp: boolean;
  pendingProfile: PendingProfile | null;
  retryCount: number;
  loadedOrgId: string | null;
  orgStatus: OrgStatus;
  org: Organisation | null;
  member: Member | null;
  setSignedOut: () => void;
  setUser: (user: SessionUser) => void;
  setProfile: (profile: UserProfile | null, status: ProfileStatus) => void;
  setEmailVerified: (verified: boolean) => void;
  beginSignUp: () => void;
  endSignUp: (pending: PendingProfile | null) => void;
  clearPendingProfile: () => void;
  retry: () => void;
  setOrgLoading: (orgId: string | null) => void;
  setOrgState: (patch: Partial<Pick<SessionState, 'orgStatus' | 'org' | 'member'>>) => void;
};

const noOrg = { loadedOrgId: null, orgStatus: 'idle', org: null, member: null } as const;

export const useSession = create<SessionState>((set) => ({
  authStatus: 'loading',
  user: null,
  profile: null,
  profileStatus: 'idle',
  signingUp: false,
  pendingProfile: null,
  retryCount: 0,
  ...noOrg,
  setSignedOut: () => set({ authStatus: 'signedOut', user: null, profile: null, profileStatus: 'idle', ...noOrg }),
  setUser: (user) => set({ authStatus: 'signedIn', user, profile: null, profileStatus: 'loading', ...noOrg }),
  setProfile: (profile, profileStatus) => set({ profile, profileStatus }),
  setEmailVerified: (emailVerified) => set((s) => (s.user ? { user: { ...s.user, emailVerified } } : {})),
  beginSignUp: () => set({ signingUp: true, pendingProfile: null }),
  endSignUp: (pendingProfile) => set({ signingUp: false, pendingProfile }),
  clearPendingProfile: () => set({ pendingProfile: null }),
  retry: () => set((s) => ({ retryCount: s.retryCount + 1, profileStatus: 'loading', ...noOrg })),
  setOrgLoading: (orgId) =>
    set({ loadedOrgId: orgId, orgStatus: orgId ? 'loading' : 'idle', org: null, member: null }),
  setOrgState: (patch) => set(patch),
}));
