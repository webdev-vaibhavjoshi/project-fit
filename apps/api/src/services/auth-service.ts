/**
 * @file Authentication, email OTP verification, and rotating refresh token business rules.
 */
import { AppError, ErrorCode, uuidv7 } from '@nutritrack/shared';
import type { AuthRepository } from '../repositories/contracts.js';
import {
  generateOtpCode,
  generateRefreshToken,
  hashPassword,
  sha256Hex,
  signAccessJwt,
  verifyPassword,
} from './crypto.js';

export interface AuthServiceConfig {
  jwtSecret: string;
  otpPepper: string;
  onDispatchOtp?: (payload: {
    email: string;
    purpose: 'verify_email' | 'reset_password';
    code: string;
  }) => void | Promise<void>;
}

export interface AuthTokenBundle {
  userId: string;
  email: string;
  emailVerified: boolean;
  accessToken: string;
  refreshToken: string;
}

const OTP_TTL_MS = 10 * 60_000;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60_000;
const MAX_OTP_ATTEMPTS = 5;

export class AuthService {
  constructor(
    private readonly repo: AuthRepository,
    private readonly cfg: AuthServiceConfig,
  ) {}

  async signUp(
    input: {
      email: string;
      password: string;
      displayName: string;
    },
    meta: { ipHash: string | null; userAgent: string | null },
  ): Promise<{ userId: string; otpRequired: boolean }> {
    const existing = await this.repo.findUserByEmail(input.email);
    if (existing) {
      if (existing.emailVerifiedAt === null && existing.status === 'active') {
        const refreshedHash = await hashPassword(input.password);
        await this.repo.updatePasswordHash(existing.id, refreshedHash);
        await this.issueOtp(existing.id, existing.email, 'verify_email');
        return { userId: existing.id, otpRequired: true };
      }
      throw new AppError({
        code: ErrorCode.CONFLICT,
        message: 'An account with this email already exists.',
        httpStatus: 409,
      });
    }

    const userId = uuidv7();
    const passwordHash = await hashPassword(input.password);
    await this.repo.createUser({ id: userId, email: input.email, passwordHash });

    await this.issueOtp(userId, input.email, 'verify_email');
    await this.repo.appendAuditEvent({
      userId,
      eventType: 'auth.signup',
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
      meta: { displayName: input.displayName },
    });

    return { userId, otpRequired: true };
  }

  async verifyEmail(
    input: {
      email: string;
      code: string;
      deviceId: string;
      platform: 'android' | 'web' | 'ios';
      deviceName: string;
      appVersion: string;
    },
    meta: { ipHash: string | null; userAgent: string | null },
  ): Promise<AuthTokenBundle> {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user) {
      throw new AppError({
        code: ErrorCode.OTP_INVALID,
        message: 'Verification code is invalid.',
        httpStatus: 400,
      });
    }

    await this.validateAndConsumeOtp(user.id, 'verify_email', input.code);
    const now = new Date();
    await this.repo.markEmailVerified(user.id, now);
    await this.repo.upsertDevice({
      deviceId: input.deviceId,
      userId: user.id,
      platform: input.platform,
      deviceName: input.deviceName,
      appVersion: input.appVersion,
    });
    await this.repo.appendAuditEvent({
      userId: user.id,
      eventType: 'auth.email_verified',
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return this.mintSession(user.id, user.email, true, input.deviceId);
  }

  async login(
    input: {
      email: string;
      password: string;
      deviceId: string;
      platform: 'android' | 'web' | 'ios';
      deviceName: string;
      appVersion: string;
    },
    meta: { ipHash: string | null; userAgent: string | null },
  ): Promise<AuthTokenBundle> {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user || user.status !== 'active') {
      await this.repo.appendAuditEvent({
        userId: null,
        eventType: 'auth.login_failed',
        ipHash: meta.ipHash,
        userAgent: meta.userAgent,
      });
      throw new AppError({
        code: ErrorCode.UNAUTHORIZED,
        message: 'Invalid email or password.',
        httpStatus: 401,
      });
    }

    const valid = await verifyPassword(user.passwordHash, input.password);
    if (!valid) {
      await this.repo.appendAuditEvent({
        userId: user.id,
        eventType: 'auth.login_failed',
        ipHash: meta.ipHash,
        userAgent: meta.userAgent,
      });
      throw new AppError({
        code: ErrorCode.UNAUTHORIZED,
        message: 'Invalid email or password.',
        httpStatus: 401,
      });
    }

    await this.repo.upsertDevice({
      deviceId: input.deviceId,
      userId: user.id,
      platform: input.platform,
      deviceName: input.deviceName,
      appVersion: input.appVersion,
    });
    await this.repo.appendAuditEvent({
      userId: user.id,
      eventType: 'auth.login_success',
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return this.mintSession(user.id, user.email, Boolean(user.emailVerifiedAt), input.deviceId);
  }

  async refresh(
    input: { refreshToken: string; deviceId: string },
    meta: { ipHash: string | null; userAgent: string | null },
  ): Promise<AuthTokenBundle> {
    const hash = sha256Hex(input.refreshToken, this.cfg.otpPepper);
    const stored = await this.repo.findRefreshTokenByHash(hash);
    if (!stored) {
      throw new AppError({
        code: ErrorCode.UNAUTHORIZED,
        message: 'Session expired. Please sign in again.',
        httpStatus: 401,
      });
    }

    const now = new Date();
    // Replay / reuse detection: revoked token reused -> revoke entire token family immediately!
    if (stored.revokedAt !== null) {
      await this.repo.revokeRefreshFamily(stored.familyId, now);
      await this.repo.appendAuditEvent({
        userId: stored.userId,
        eventType: 'auth.refresh_reuse_detected',
        ipHash: meta.ipHash,
        userAgent: meta.userAgent,
        meta: { familyId: stored.familyId },
      });
      throw new AppError({
        code: ErrorCode.REFRESH_REUSE_DETECTED,
        message: 'Session security check failed. Please sign in again.',
        httpStatus: 401,
      });
    }

    if (stored.expiresAt <= now) {
      throw new AppError({
        code: ErrorCode.TOKEN_EXPIRED,
        message: 'Refresh token expired. Please sign in again.',
        httpStatus: 401,
      });
    }

    const user = await this.repo.findUserById(stored.userId);
    if (!user || user.status !== 'active') {
      throw new AppError({
        code: ErrorCode.UNAUTHORIZED,
        message: 'Account unavailable.',
        httpStatus: 401,
      });
    }

    const rawNext = generateRefreshToken();
    const nextTokenId = uuidv7();
    await this.repo.rotateRefreshToken(
      stored.id,
      {
        id: nextTokenId,
        userId: stored.userId,
        deviceId: input.deviceId,
        familyId: stored.familyId,
        tokenHash: sha256Hex(rawNext, this.cfg.otpPepper),
        expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
      },
      now,
    );

    const accessToken = await signAccessJwt(
      { sub: user.id, deviceId: input.deviceId },
      this.cfg.jwtSecret,
    );

    return {
      userId: user.id,
      email: user.email,
      emailVerified: Boolean(user.emailVerifiedAt),
      accessToken,
      refreshToken: rawNext,
    };
  }

  async logout(refreshToken: string, userId: string): Promise<void> {
    const hash = sha256Hex(refreshToken, this.cfg.otpPepper);
    const stored = await this.repo.findRefreshTokenByHash(hash);
    if (stored && stored.userId === userId) {
      await this.repo.revokeRefreshFamily(stored.familyId, new Date());
    }
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await this.repo.findUserByEmail(email);
    if (!user) return; // Prevent account enumeration by returning generic success.
    await this.issueOtp(user.id, user.email, 'reset_password');
  }

  async resetPassword(
    input: { email: string; code: string; newPassword: string },
    meta: { ipHash: string | null; userAgent: string | null },
  ): Promise<void> {
    const user = await this.repo.findUserByEmail(input.email);
    if (!user) {
      throw new AppError({
        code: ErrorCode.OTP_INVALID,
        message: 'Invalid or expired reset code.',
        httpStatus: 400,
      });
    }

    await this.validateAndConsumeOtp(user.id, 'reset_password', input.code);
    const newHash = await hashPassword(input.newPassword);
    await this.repo.updatePasswordHash(user.id, newHash);
    await this.repo.revokeAllUserRefreshTokens(user.id, new Date());
    await this.repo.appendAuditEvent({
      userId: user.id,
      eventType: 'auth.password_reset',
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });
  }

  private async issueOtp(
    userId: string,
    email: string,
    purpose: 'verify_email' | 'reset_password',
  ): Promise<void> {
    const code = generateOtpCode();
    const codeHash = sha256Hex(code, this.cfg.otpPepper);
    await this.repo.createOtp({
      id: uuidv7(),
      userId,
      purpose,
      codeHash,
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });
    await this.cfg.onDispatchOtp?.({ email, purpose, code });
  }

  private async validateAndConsumeOtp(
    userId: string,
    purpose: 'verify_email' | 'reset_password',
    code: string,
  ): Promise<void> {
    const otp = await this.repo.findLatestActiveOtp(userId, purpose);
    if (!otp) {
      throw new AppError({
        code: ErrorCode.OTP_EXPIRED,
        message: 'No active code found. Request a new one.',
        httpStatus: 400,
      });
    }
    if (otp.expiresAt <= new Date()) {
      throw new AppError({
        code: ErrorCode.OTP_EXPIRED,
        message: 'Verification code expired. Request a new one.',
        httpStatus: 400,
      });
    }
    if (otp.attempts >= MAX_OTP_ATTEMPTS) {
      throw new AppError({
        code: ErrorCode.OTP_LOCKED,
        message: 'Too many incorrect attempts. Request a new verification code.',
        httpStatus: 429,
      });
    }

    const suppliedHash = sha256Hex(code, this.cfg.otpPepper);
    if (suppliedHash !== otp.codeHash) {
      await this.repo.incrementOtpAttempts(otp.id);
      throw new AppError({
        code: ErrorCode.OTP_INVALID,
        message: 'Verification code is incorrect.',
        httpStatus: 400,
      });
    }

    await this.repo.consumeOtp(otp.id, new Date());
  }

  private async mintSession(
    userId: string,
    email: string,
    emailVerified: boolean,
    deviceId: string,
  ): Promise<AuthTokenBundle> {
    const now = new Date();
    const rawRefresh = generateRefreshToken();
    await this.repo.insertRefreshToken({
      id: uuidv7(),
      userId,
      deviceId,
      familyId: uuidv7(),
      tokenHash: sha256Hex(rawRefresh, this.cfg.otpPepper),
      expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
    });

    const accessToken = await signAccessJwt({ sub: userId, deviceId }, this.cfg.jwtSecret);
    return {
      userId,
      email,
      emailVerified,
      accessToken,
      refreshToken: rawRefresh,
    };
  }
}
