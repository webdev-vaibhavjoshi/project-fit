/**
 * @file Hardware-backed Keystore wrapper for sensitive secrets (DB passphrase, JWTs, Gemini key).
 * Never store secrets or Gemini API keys inside SQLite or MySQL domain tables.
 */
import { SecureStorage } from '@aparajita/capacitor-secure-storage';
import { Capacitor } from '@capacitor/core';
import { AppError, ErrorCode, uuidv7 } from '@nutritrack/shared';

export type KeystoreKey =
  | 'db_passphrase'
  | 'access_token'
  | 'refresh_token'
  | 'gemini_api_key'
  | 'gemini_model'
  | 'device_id';

const WEB_PREFIX = 'nutritrack_sec_v2_';

function randomHex256(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Returns true when secrets are stored in Android Keystore / iOS Keychain rather than Web storage.
 */
export function isHardwareKeystoreAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Read a secret value by key from Keystore (native) or namespaced Web storage fallback.
 */
export async function getSecret(key: KeystoreKey): Promise<string | null> {
  try {
    if (isHardwareKeystoreAvailable()) {
      return await SecureStorage.getItem(key);
    }
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage.getItem(`${WEB_PREFIX}${key}`);
  } catch (cause) {
    throw new AppError({
      code: ErrorCode.STORAGE_ERROR,
      message: `Failed to read secure key: ${key}`,
      cause,
    });
  }
}

/**
 * Persist a secret value by key in Keystore (native) or namespaced Web storage fallback.
 */
export async function setSecret(key: KeystoreKey, value: string): Promise<void> {
  try {
    if (isHardwareKeystoreAvailable()) {
      await SecureStorage.setItem(key, value);
      return;
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`${WEB_PREFIX}${key}`, value);
    }
  } catch (cause) {
    throw new AppError({
      code: ErrorCode.STORAGE_ERROR,
      message: `Failed to write secure key: ${key}`,
      cause,
    });
  }
}

/**
 * Remove a secret value by key.
 */
export async function removeSecret(key: KeystoreKey): Promise<void> {
  try {
    if (isHardwareKeystoreAvailable()) {
      await SecureStorage.removeItem(key);
      return;
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(`${WEB_PREFIX}${key}`);
    }
  } catch (cause) {
    throw new AppError({
      code: ErrorCode.STORAGE_ERROR,
      message: `Failed to remove secure key: ${key}`,
      cause,
    });
  }
}

/**
 * Fetch or generate the 256-bit SQLCipher database encryption passphrase.
 */
export async function getOrCreateDbPassphrase(): Promise<string> {
  const existing = await getSecret('db_passphrase');
  if (existing && existing.length >= 32) {
    return existing;
  }
  const created = randomHex256();
  await setSecret('db_passphrase', created);
  return created;
}

/**
 * Fetch or generate this device's stable UUIDv7 identifier used in sync metadata.
 */
export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await getSecret('device_id');
  if (existing) {
    return existing;
  }
  const created = uuidv7();
  await setSecret('device_id', created);
  return created;
}

/**
 * Clear stored JWT auth tokens on sign-out or session expiry.
 */
export async function clearAuthTokens(): Promise<void> {
  await Promise.all([removeSecret('access_token'), removeSecret('refresh_token')]);
}
