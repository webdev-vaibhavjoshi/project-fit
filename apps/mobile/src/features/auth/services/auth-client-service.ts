/**
 * @file Auth session service coordinating Keystore tokens, API calls, guest mode, and account linking.
 */
import { LOCAL_ANON_USER_ID } from '@nutritrack/shared';
import { NutriTrackApiClient, type AuthSessionResponse } from '../../../lib/api-client';
import { clearAuthTokens, getOrCreateDeviceId, getSecret } from '../../../lib/keystore';
import { useSyncStore } from '../../../sync';

export interface ActiveSessionState {
  userId: string;
  isGuest: boolean;
  email: string | null;
}

const SESSION_META_KEY = 'nutritrack_session_meta_v2';

function readStoredMeta(): { userId: string; email: string | null } | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  const raw = window.localStorage.getItem(SESSION_META_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as { userId: string; email: string | null };
  } catch {
    return null;
  }
}

function writeStoredMeta(meta: { userId: string; email: string | null } | null): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  if (!meta) {
    window.localStorage.removeItem(SESSION_META_KEY);
    return;
  }
  window.localStorage.setItem(SESSION_META_KEY, JSON.stringify(meta));
}

const apiClient = new NutriTrackApiClient();

/**
 * Determine current active user identity (signed-in UUIDv7 vs local guest mode vs signed-out).
 */
export async function getActiveSession(): Promise<ActiveSessionState | null> {
  const token = await getSecret('access_token');
  const meta = readStoredMeta();
  if (token && meta?.userId) {
    return { userId: meta.userId, isGuest: false, email: meta.email };
  }
  if (meta?.userId === LOCAL_ANON_USER_ID) {
    return { userId: LOCAL_ANON_USER_ID, isGuest: true, email: null };
  }
  return null;
}

/**
 * Persist guest local-only session identity cleanly.
 */
export async function activateLocalGuestSession(): Promise<ActiveSessionState> {
  await clearAuthTokens();
  await getOrCreateDeviceId();
  writeStoredMeta({ userId: LOCAL_ANON_USER_ID, email: null });
  return { userId: LOCAL_ANON_USER_ID, isGuest: true, email: null };
}

/**
 * Persist authenticated session tokens & metadata after login or OTP verification.
 */
export function recordAuthenticatedSession(res: AuthSessionResponse): ActiveSessionState {
  writeStoredMeta({ userId: res.userId, email: res.email });
  useSyncStore.getState().setStatus({ sessionExpired: false });
  return { userId: res.userId, isGuest: false, email: res.email };
}

/**
 * Request account creation + email verification OTP.
 */
export async function signUpAccount(payload: {
  email: string;
  password: string;
  displayName: string;
}): Promise<{ userId: string; otpRequired: boolean }> {
  return apiClient.signUp(payload);
}

/**
 * Verify signup OTP and activate authenticated session.
 */
export async function verifySignUpOtp(payload: {
  email: string;
  code: string;
}): Promise<ActiveSessionState> {
  const res = await apiClient.verifyEmail(payload);
  return recordAuthenticatedSession(res);
}

/**
 * Sign in with email and password and persist rotated tokens.
 */
export async function loginAccount(payload: {
  email: string;
  password: string;
}): Promise<ActiveSessionState> {
  const res = await apiClient.login(payload);
  return recordAuthenticatedSession(res);
}

/**
 * Initiate forgot-password OTP dispatch.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  await apiClient.forgotPassword(email);
}

/**
 * Complete password reset with OTP + new password.
 */
export async function confirmPasswordReset(payload: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<void> {
  await apiClient.resetPassword(payload);
}

/**
 * Revoke server refresh token family and clear local session metadata.
 */
export async function logoutAccount(): Promise<void> {
  try {
    await apiClient.logout();
  } catch {
    // Allow signing out cleanly even if the network or API is unreachable.
  } finally {
    await clearAuthTokens();
    writeStoredMeta(null);
  }
}
