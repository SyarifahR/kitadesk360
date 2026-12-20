import { create } from 'zustand';

import type { AuthStatus, ProfileDraft, ProfileErrors, ProfileStatus } from '@/features/auth/logic';
import type { UserProfile } from '@/features/auth/profile';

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
  setSignedOut: () => void;
  setUser: (user: SessionUser) => void;
  setProfile: (profile: UserProfile | null, status: ProfileStatus) => void;
  setEmailVerified: (verified: boolean) => void;
  beginSignUp: () => void;
  endSignUp: (pending: PendingProfile | null) => void;
  clearPendingProfile: () => void;
  retry: () => void;
};

export const useSession = create<SessionState>((set) => ({
  authStatus: 'loading',
  user: null,
  profile: null,
  profileStatus: 'idle',
  signingUp: false,
  pendingProfile: null,
  retryCount: 0,
  setSignedOut: () => set({ authStatus: 'signedOut', user: null, profile: null, profileStatus: 'idle' }),
  setUser: (user) => set({ authStatus: 'signedIn', user, profile: null, profileStatus: 'loading' }),
  setProfile: (profile, profileStatus) => set({ profile, profileStatus }),
  setEmailVerified: (emailVerified) => set((s) => (s.user ? { user: { ...s.user, emailVerified } } : {})),
  beginSignUp: () => set({ signingUp: true, pendingProfile: null }),
  endSignUp: (pendingProfile) => set({ signingUp: false, pendingProfile }),
  clearPendingProfile: () => set({ pendingProfile: null }),
  retry: () => set((s) => ({ retryCount: s.retryCount + 1, profileStatus: 'loading' })),
}));
