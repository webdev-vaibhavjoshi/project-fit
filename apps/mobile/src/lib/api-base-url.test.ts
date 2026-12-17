/**
 * @file Unit tests for runtime API server URL configuration and dynamic NutriTrackApiClient resolution.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_API_BASE_URL, getApiBaseUrl, setApiBaseUrl } from './api-base-url';
import { NutriTrackApiClient } from './api-client';

describe('api-base-url', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('defaults to compile-time fallback and normalizes overrides', () => {
    expect(getApiBaseUrl()).toBe(DEFAULT_API_BASE_URL);
    expect(setApiBaseUrl('http://172.16.22.60:4000/')).toBe('http://172.16.22.60:4000');
    expect(getApiBaseUrl()).toBe('http://172.16.22.60:4000');
    expect(setApiBaseUrl('')).toBe(DEFAULT_API_BASE_URL);
  });

  it('rejects non-HTTP(S) or invalid URLs', () => {
    expect(() => setApiBaseUrl('not-a-url')).toThrow();
    expect(() => setApiBaseUrl('ftp://example.com')).toThrow();
  });

  it('updates NutriTrackApiClient request target without recreating the client instance', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ userId: 'u1', otpRequired: true }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const client = new NutriTrackApiClient({ fetchFn: fetchMock });

    setApiBaseUrl('http://192.168.1.50:4000');
    await client.signUp({ email: 'a@b.com', password: 'Password1!', displayName: 'Test' });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://192.168.1.50:4000/v1/auth/signup',
      expect.any(Object),
    );
  });
});
