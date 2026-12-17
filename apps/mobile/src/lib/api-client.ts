/**
 * @file Authenticated API HTTP client with automatic access-token refresh rotation.
 */
import { AppError, ErrorCode, type SyncMutation } from '@nutritrack/shared';
import { getApiBaseUrl } from './api-base-url';
import { clearAuthTokens, getOrCreateDeviceId, getSecret, setSecret } from './keystore';

export interface AuthSessionResponse {
  userId: string;
  email: string;
  emailVerified: boolean;
  accessToken: string;
  refreshToken: string;
}

export interface SyncPushApiResult {
  results: Array<{
    clientMutationId: string;
    status: 'applied' | 'duplicate' | 'skipped_older';
  }>;
}

export interface SyncPullApiResult {
  changes: Array<{
    seq: number;
    entity: SyncMutation['entity'];
    entityId: string;
    op: 'upsert' | 'delete';
    payload: Record<string, unknown> | null;
    changedAt: string;
  }>;
  nextCursor: number;
  hasMore: boolean;
}

export interface ApiTransport {
  fetchFn?: typeof fetch;
  baseUrl?: string;
}

/**
 * HTTP client communicating with `@nutritrack/api` `/v1/*` routes using Bearer JWTs from Keystore.
 */
export class NutriTrackApiClient {
  private readonly explicitBaseUrl: string | null;
  private readonly fetchFn: typeof fetch;
  private refreshInFlight: Promise<string> | null = null;

  constructor(transport?: ApiTransport) {
    this.explicitBaseUrl = transport?.baseUrl ? transport.baseUrl.replace(/\/+$/, '') : null;
    this.fetchFn = transport?.fetchFn ?? fetch.bind(globalThis);
  }

  private getBaseUrl(): string {
    return (this.explicitBaseUrl ?? getApiBaseUrl()).replace(/\/+$/, '');
  }

  private async requestJson<T>(
    path: string,
    init: RequestInit & { auth?: boolean; retryOn401?: boolean } = {},
  ): Promise<T> {
    const { auth = false, retryOn401 = true, ...fetchInit } = init;
    const headers = new Headers(fetchInit.headers);
    if (fetchInit.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    if (auth) {
      const token = await getSecret('access_token');
      if (!token) {
        throw new AppError({
          code: ErrorCode.UNAUTHORIZED,
          message: 'No access token stored.',
          httpStatus: 401,
        });
      }
      headers.set('Authorization', `Bearer ${token}`);
    }

    let response: Response;
    const baseUrl = this.getBaseUrl();
    try {
      response = await this.fetchFn(`${baseUrl}${path}`, { ...fetchInit, headers });
    } catch (cause) {
      throw new AppError({
        code: ErrorCode.OFFLINE,
        message: `Cannot reach server at ${baseUrl}.`,
        httpStatus: 0,
        retryable: true,
        cause,
      });
    }

    if (response.status === 401 && auth && retryOn401) {
      const freshAccess = await this.rotateSession();
      const retryHeaders = new Headers(headers);
      retryHeaders.set('Authorization', `Bearer ${freshAccess}`);
      return this.requestJson<T>(path, {
        ...fetchInit,
        headers: retryHeaders,
        auth: false,
        retryOn401: false,
      });
    }

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: { code?: string; message?: string };
      } | null;
      throw new AppError({
        code: (body?.error?.code as never) ?? ErrorCode.INTERNAL_ERROR,
        message: body?.error?.message ?? `Request failed (${response.status})`,
        httpStatus: response.status,
        retryable: response.status >= 500 || response.status === 429,
      });
    }

    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  private async rotateSession(): Promise<string> {
    if (this.refreshInFlight) return this.refreshInFlight;

    this.refreshInFlight = (async () => {
      const refreshToken = await getSecret('refresh_token');
      const deviceId = await getOrCreateDeviceId();
      if (!refreshToken) {
        throw new AppError({
          code: ErrorCode.UNAUTHORIZED,
          message: 'Session expired. Please sign in again.',
          httpStatus: 401,
        });
      }
      try {
        const res = await this.requestJson<AuthSessionResponse>('/v1/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({ refreshToken, deviceId }),
          auth: false,
          retryOn401: false,
        });
        await setSecret('access_token', res.accessToken);
        await setSecret('refresh_token', res.refreshToken);
        return res.accessToken;
      } catch (err) {
        await clearAuthTokens();
        throw err;
      } finally {
        this.refreshInFlight = null;
      }
    })();

    return this.refreshInFlight;
  }

  public signUp(payload: { email: string; password: string; displayName: string }): Promise<{
    userId: string;
    otpRequired: boolean;
  }> {
    return this.requestJson('/v1/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public async verifyEmail(payload: { email: string; code: string }): Promise<AuthSessionResponse> {
    const deviceId = await getOrCreateDeviceId();
    const res = await this.requestJson<AuthSessionResponse>('/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        deviceId,
        platform: 'android',
        deviceName: 'NutriTrack App',
        appVersion: '2.0.0',
      }),
    });
    await setSecret('access_token', res.accessToken);
    await setSecret('refresh_token', res.refreshToken);
    return res;
  }

  public async login(payload: { email: string; password: string }): Promise<AuthSessionResponse> {
    const deviceId = await getOrCreateDeviceId();
    const res = await this.requestJson<AuthSessionResponse>('/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        deviceId,
        platform: 'android',
        deviceName: 'NutriTrack App',
        appVersion: '2.0.0',
      }),
    });
    await setSecret('access_token', res.accessToken);
    await setSecret('refresh_token', res.refreshToken);
    return res;
  }

  public async logout(): Promise<void> {
    const refreshToken = await getSecret('refresh_token');
    try {
      if (refreshToken) {
        await this.requestJson('/v1/auth/logout', {
          method: 'POST',
          auth: true,
          body: JSON.stringify({ refreshToken }),
        });
      }
    } finally {
      await clearAuthTokens();
    }
  }

  public forgotPassword(email: string): Promise<{ status: string }> {
    return this.requestJson('/v1/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  public resetPassword(payload: {
    email: string;
    code: string;
    newPassword: string;
  }): Promise<void> {
    return this.requestJson('/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  public pushMutations(mutations: ReadonlyArray<SyncMutation>): Promise<SyncPushApiResult> {
    return this.requestJson('/v1/sync/push', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ mutations }),
    });
  }

  public pullChanges(cursor: number, limit = 200): Promise<SyncPullApiResult> {
    return this.requestJson(`/v1/sync/pull?cursor=${cursor}&limit=${limit}`, {
      method: 'GET',
      auth: true,
    });
  }

  public exportAccountData(): Promise<Record<string, unknown>> {
    return this.requestJson('/v1/account/export', { method: 'GET', auth: true });
  }

  public deleteAccount(): Promise<void> {
    return this.requestJson('/v1/account', { method: 'DELETE', auth: true });
  }

  public submitFeedback(payload: {
    category: 'bug' | 'feature' | 'nutrition' | 'other';
    message: string;
    appVersion?: string;
  }): Promise<{ id: string }> {
    return this.requestJson('/v1/feedback', {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ appVersion: '2.0.0', ...payload }),
    });
  }
}
