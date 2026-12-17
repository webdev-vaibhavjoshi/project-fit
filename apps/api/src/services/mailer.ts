/**
 * @file SMTP email OTP dispatcher using nodemailer and environment variables (with local dev console fallback).
 */
import nodemailer from 'nodemailer';
import { AppError, ErrorCode } from '@nutritrack/shared';
import { loadApiEnv } from '../db/config.js';

export interface OtpDispatchPayload {
  email: string;
  purpose: 'verify_email' | 'reset_password';
  code: string;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

/**
 * Resolve SMTP settings from environment variables (`apps/api/.env` or process env).
 */
export function resolveSmtpConfig(env: NodeJS.ProcessEnv = process.env): SmtpConfig | null {
  loadApiEnv();
  const host = env['SMTP_HOST']?.trim();
  const user = env['SMTP_USER']?.trim();
  const pass = env['SMTP_PASSWORD']?.trim();
  if (!host || !user || !pass) {
    return null;
  }
  const port = Number(env['SMTP_PORT']?.trim() || '587');
  const secureRaw = env['SMTP_SECURE']?.trim().toLowerCase();
  const secure = secureRaw ? secureRaw === 'true' : port === 465;
  const from = env['SMTP_FROM']?.trim() || `NutriTrack AI <${user}>`;
  return { host, port, secure, user, pass, from };
}

/**
 * Create the OTP dispatcher used by `AuthService`. Sends real email when `SMTP_*` is configured;
 * prints the code in non-production terminals when unconfigured so local testing is unblocked.
 */
export function createOtpDispatcher(
  env: NodeJS.ProcessEnv = process.env,
): (payload: OtpDispatchPayload) => Promise<void> {
  const smtp = resolveSmtpConfig(env);
  const transporter = smtp
    ? nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: { user: smtp.user, pass: smtp.pass },
      })
    : null;

  return async ({ email, purpose, code }) => {
    if (!transporter || !smtp) {
      if (env['NODE_ENV'] === 'production') {
        throw new AppError({
          code: ErrorCode.INTERNAL_ERROR,
          message: 'SMTP email transport is not configured.',
          httpStatus: 500,
        });
      }
      console.warn(
        `[DEV OTP] SMTP not configured in apps/api/.env — ${purpose} code for ${email}: ${code}`,
      );
      return;
    }

    const isReset = purpose === 'reset_password';
    const subject = isReset
      ? 'NutriTrack AI Password Reset Code'
      : 'Verify your NutriTrack AI Email';
    const actionText = isReset ? 'reset your password' : 'verify your email address';

    try {
      await transporter.sendMail({
        from: smtp.from,
        to: email,
        subject,
        text: `Your NutriTrack AI verification code is ${code}. Use it to ${actionText}. It expires in 10 minutes.`,
        html: `<div style="font-family:system-ui,sans-serif;max-width:460px;margin:0 auto;padding:20px">
          <h2 style="margin:0 0 8px">NutriTrack AI</h2>
          <p style="color:#475569;margin:0 0 16px">Use this 6-digit code to ${actionText} (expires in 10 minutes):</p>
          <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 18px;border-radius:12px;background:#eef3ff;color:#11131a;text-align:center">${code}</div>
        </div>`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[SMTP OTP ERROR] Failed sending ${purpose} email to ${email}: ${msg}`);
      throw new AppError({
        code: ErrorCode.INTERNAL_ERROR,
        message: 'Could not send verification email. Check SMTP settings and authorized IP.',
        httpStatus: 500,
        cause: err,
      });
    }
  };
}
