/**
 * @file Unit tests for SMTP OTP mailer resolution and dev/prod dispatch behavior.
 */
import { describe, expect, it, vi } from 'vitest';
import { createOtpDispatcher, resolveSmtpConfig } from './mailer.js';

describe('OTP Mailer', () => {
  it('resolves SMTP settings from environment variables cleanly', () => {
    expect(resolveSmtpConfig({ SMTP_HOST: 'smtp.gmail.com', SMTP_USER: '' })).toBeNull();

    expect(
      resolveSmtpConfig({
        SMTP_HOST: 'smtp.gmail.com',
        SMTP_PORT: '465',
        SMTP_USER: 'user@gmail.com',
        SMTP_PASSWORD: 'app-password',
      }),
    ).toEqual({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      user: 'user@gmail.com',
      pass: 'app-password',
      from: 'NutriTrack AI <user@gmail.com>',
    });
  });

  it('logs OTP in development fallback and fails loudly in production without SMTP', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const devDispatch = createOtpDispatcher({ NODE_ENV: 'development' });
      await devDispatch({ email: 'a@example.com', purpose: 'verify_email', code: '654321' });
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('654321'));

      const prodDispatch = createOtpDispatcher({ NODE_ENV: 'production' });
      await expect(
        prodDispatch({ email: 'a@example.com', purpose: 'verify_email', code: '654321' }),
      ).rejects.toThrow(/SMTP email transport is not configured/);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
