/**
 * @file Repository interface contracts separating Fastify services from MySQL Kysely persistence.
 */
import type { SyncEntityType } from '@nutritrack/shared';

export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
  status: 'active' | 'locked' | 'deleted';
}

export interface StoredOtp {
  id: string;
  userId: string;
  purpose: 'verify_email' | 'reset_password';
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
}

export interface StoredRefreshToken {
  id: string;
  userId: string;
  deviceId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  replacedBy: string | null;
}

export interface SyncChangeItem {
  seq: number;
  entity: SyncEntityType;
  entityId: string;
  op: 'upsert' | 'delete';
  payload: Record<string, unknown> | null;
  changedAt: string;
}

export interface AuthRepository {
  findUserByEmail(email: string): Promise<StoredUser | null>;
  findUserById(userId: string): Promise<StoredUser | null>;
  createUser(user: { id: string; email: string; passwordHash: string }): Promise<StoredUser>;
  markEmailVerified(userId: string, verifiedAt: Date): Promise<void>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
  upsertDevice(input: {
    deviceId: string;
    userId: string;
    platform: 'android' | 'web' | 'ios';
    deviceName: string;
    appVersion: string;
  }): Promise<void>;
  createOtp(otp: Omit<StoredOtp, 'attempts' | 'consumedAt'>): Promise<void>;
  findLatestActiveOtp(
    userId: string,
    purpose: 'verify_email' | 'reset_password',
  ): Promise<StoredOtp | null>;
  incrementOtpAttempts(otpId: string): Promise<void>;
  consumeOtp(otpId: string, consumedAt: Date): Promise<void>;
  insertRefreshToken(token: Omit<StoredRefreshToken, 'revokedAt' | 'replacedBy'>): Promise<void>;
  findRefreshTokenByHash(tokenHash: string): Promise<StoredRefreshToken | null>;
  rotateRefreshToken(
    oldTokenId: string,
    newToken: Omit<StoredRefreshToken, 'revokedAt' | 'replacedBy'>,
    now: Date,
  ): Promise<void>;
  revokeRefreshFamily(familyId: string, now: Date): Promise<void>;
  revokeAllUserRefreshTokens(userId: string, now: Date): Promise<void>;
  appendAuditEvent(input: {
    userId: string | null;
    eventType: string;
    ipHash: string | null;
    userAgent: string | null;
    meta?: Record<string, unknown>;
  }): Promise<void>;
}

export interface SyncMutationRecord {
  clientMutationId: string;
  entity: SyncEntityType;
  entityId: string;
  op: 'upsert' | 'delete';
  updatedAt: Date;
  deletedAt: Date | null;
  version: number;
  deviceId: string;
  payload: Record<string, unknown>;
}

export interface SyncRepository {
  applyMutationLww(
    userId: string,
    mutation: SyncMutationRecord,
  ): Promise<{ status: 'applied' | 'skipped_older'; seq: number | null }>;
  pullChangesSince(
    userId: string,
    cursor: number,
    limit: number,
  ): Promise<{ changes: SyncChangeItem[]; nextCursor: number; hasMore: boolean }>;
}

export interface AccountRepository {
  exportUserData(userId: string): Promise<Record<string, unknown>>;
  purgeUserAccount(userId: string): Promise<void>;
  saveFeedback(input: {
    id: string;
    userId: string;
    category: 'bug' | 'feature' | 'nutrition' | 'other';
    message: string;
    appVersion: string;
  }): Promise<void>;
}
