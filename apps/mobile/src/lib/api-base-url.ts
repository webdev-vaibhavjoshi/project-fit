/**
 * @file Runtime-configurable API server base URL helper for mobile LAN testing and production builds.
 */
import { AppError, ErrorCode } from '@nutritrack/shared';

const API_BASE_URL_STORAGE_KEY = 'nutritrack_api_base_url_v1';

/**
 * Compile-time fallback API server URL (defaults to `http://localhost:4000` in local dev).
 */
export const DEFAULT_API_BASE_URL = (
  (import.meta.env['VITE_API_BASE_URL'] as string | undefined)?.trim() || 'http://localhost:4000'
).replace(/\/+$/, '');

/**
 * Read the effective API base URL from local storage override or compile-time default.
 */
export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined' && window.localStorage) {
    const stored = window.localStorage.getItem(API_BASE_URL_STORAGE_KEY)?.trim();
    if (stored) {
      return stored.replace(/\/+$/, '');
    }
  }
  return DEFAULT_API_BASE_URL;
}

/**
 * Validate and persist an API base URL override, or reset to default when empty.
 */
export function setApiBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(API_BASE_URL_STORAGE_KEY);
    }
    return DEFAULT_API_BASE_URL;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError({
      code: ErrorCode.VALIDATION_ERROR,
      message: 'Enter a valid URL starting with https:// or http://',
      httpStatus: 400,
    });
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new AppError({
      code: ErrorCode.VALIDATION_ERROR,
      message: 'API URL must use https:// or http://',
      httpStatus: 400,
    });
  }

  const normalized = parsed.toString().replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(API_BASE_URL_STORAGE_KEY, normalized);
  }
  return normalized;
}

/**
 * Probe `<baseUrl>/health` with a short timeout to verify connectivity from the device.
 */
export async function checkApiHealth(baseUrl: string = getApiBaseUrl()): Promise<boolean> {
  const target = baseUrl.trim().replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${target}/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const body = (await res.json().catch(() => null)) as { status?: string } | null;
    return body?.status === 'ok';
  } catch {
    return false;
  } finally {
    globalThis.clearTimeout(timer);
  }
}
