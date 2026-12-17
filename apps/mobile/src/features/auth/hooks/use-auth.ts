/**
 * @file Auth feature hooks integrating AuthService, local SQLite bootstrap, and session state.
 */
import { LOCAL_ANON_USER_ID } from '@nutritrack/shared';
import { create } from 'zustand';
import {
  bootstrapLocalDatabase,
  hasCompletedOnboarding,
  reassignLocalRecordsToUser,
} from '../repositories/auth-local-repository';
import {
  activateLocalGuestSession,
  confirmPasswordReset,
  getActiveSession,
  loginAccount,
  logoutAccount,
  requestPasswordReset,
  signUpAccount,
  verifySignUpOtp,
  type ActiveSessionState,
} from '../services/auth-client-service';

interface SessionStore {
  session: ActiveSessionState | null;
  pendingEmail: string | null;
  bootstrapped: boolean;
  onboarded: boolean;
  setSession: (session: ActiveSessionState | null) => void;
  setPendingEmail: (email: string | null) => void;
  setBootState: (patch: { bootstrapped?: boolean; onboarded?: boolean }) => void;
}

export const useAuthStore = create<SessionStore>((set) => ({
  session: null,
  pendingEmail: null,
  bootstrapped: false,
  onboarded: false,
  setSession: (session) => set({ session }),
  setPendingEmail: (pendingEmail) => set({ pendingEmail }),
  setBootState: (patch) => set((s) => ({ ...s, ...patch })),
}));

/**
 * Bootstrap SQLite, seed global foods, run one-time IndexedDB migration, and check auth + profile.
 */
export async function bootstrapAppState(): Promise<{
  session: ActiveSessionState | null;
  onboarded: boolean;
}> {
  const session = await getActiveSession();
  const activeUserId = session?.userId ?? LOCAL_ANON_USER_ID;
  const { onboarded } = await bootstrapLocalDatabase(activeUserId);

  useAuthStore.getState().setSession(session);
  useAuthStore.getState().setBootState({ bootstrapped: true, onboarded });
  return { session, onboarded };
}

/**
 * Activate guest local-only mode and route to onboarding or Today.
 */
export async function startLocalOnlySession(): Promise<{ onboarded: boolean }> {
  const session = await activateLocalGuestSession();
  const onboarded = await hasCompletedOnboarding(session.userId);
  useAuthStore.getState().setSession(session);
  useAuthStore.getState().setBootState({ bootstrapped: true, onboarded });
  return { onboarded };
}

/**
 * Complete login or email verification and attach existing local guest rows if present.
 */
export async function finalizeAuthenticatedSession(
  session: ActiveSessionState,
): Promise<{ onboarded: boolean }> {
  const { onboarded } = await reassignLocalRecordsToUser(session.userId);
  useAuthStore.getState().setSession(session);
  useAuthStore.getState().setBootState({ bootstrapped: true, onboarded });
  return { onboarded };
}

export {
  confirmPasswordReset,
  loginAccount,
  logoutAccount,
  requestPasswordReset,
  signUpAccount,
  verifySignUpOtp,
};
