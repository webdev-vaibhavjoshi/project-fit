/**
 * @file Parameterized Kysely MySQL repository for users, devices, refresh tokens, OTPs, and audit logs.
 */
import { bytesToUuid, uuidToBytes } from '@nutritrack/shared';
import type { Kysely } from 'kysely';
import type { Database } from '../db/schema.js';
import type { AuthRepository, StoredOtp, StoredRefreshToken, StoredUser } from './contracts.js';

const toBuf = (id: string): Buffer => Buffer.from(uuidToBytes(id));

export class MysqlAuthRepository implements AuthRepository {
  constructor(private readonly db: Kysely<Database>) {}

  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const row = await this.db
      .selectFrom('users')
      .selectAll()
      .where('email', '=', email)
      .executeTakeFirst();
    if (!row) return null;
    return {
      id: bytesToUuid(row.id),
      email: row.email,
      passwordHash: row.password_hash,
      emailVerifiedAt: row.email_verified_at,
      status: row.status,
    };
  }

  async findUserById(userId: string): Promise<StoredUser | null> {
    const row = await this.db
      .selectFrom('users')
      .selectAll()
      .where('id', '=', toBuf(userId))
      .executeTakeFirst();
    if (!row) return null;
    return {
      id: bytesToUuid(row.id),
      email: row.email,
      passwordHash: row.password_hash,
      emailVerifiedAt: row.email_verified_at,
      status: row.status,
    };
  }

  async createUser(user: { id: string; email: string; passwordHash: string }): Promise<StoredUser> {
    const now = new Date();
    await this.db
      .insertInto('users')
      .values({
        id: toBuf(user.id),
        email: user.email,
        password_hash: user.passwordHash,
        email_verified_at: null,
        status: 'active',
        created_at: now,
        updated_at: now,
      })
      .execute();
    return {
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
      emailVerifiedAt: null,
      status: 'active',
    };
  }

  async markEmailVerified(userId: string, verifiedAt: Date): Promise<void> {
    await this.db
      .updateTable('users')
      .set({ email_verified_at: verifiedAt, updated_at: verifiedAt })
      .where('id', '=', toBuf(userId))
      .execute();
  }

  async updatePasswordHash(userId: string, passwordHash: string): Promise<void> {
    await this.db
      .updateTable('users')
      .set({ password_hash: passwordHash, updated_at: new Date() })
      .where('id', '=', toBuf(userId))
      .execute();
  }

  async upsertDevice(input: {
    deviceId: string;
    userId: string;
    platform: 'android' | 'web' | 'ios';
    deviceName: string;
    appVersion: string;
  }): Promise<void> {
    const now = new Date();
    await this.db
      .insertInto('devices')
      .values({
        id: toBuf(input.deviceId),
        user_id: toBuf(input.userId),
        platform: input.platform,
        device_name: input.deviceName,
        app_version: input.appVersion,
        last_seen_at: now,
        created_at: now,
      })
      .onDuplicateKeyUpdate({
        last_seen_at: now,
        device_name: input.deviceName,
        app_version: input.appVersion,
      })
      .execute();
  }

  async createOtp(otp: Omit<StoredOtp, 'attempts' | 'consumedAt'>): Promise<void> {
    await this.db
      .insertInto('one_time_codes')
      .values({
        id: toBuf(otp.id),
        user_id: toBuf(otp.userId),
        purpose: otp.purpose,
        code_hash: otp.codeHash,
        attempts: 0,
        expires_at: otp.expiresAt,
        consumed_at: null,
        created_at: new Date(),
      })
      .execute();
  }

  async findLatestActiveOtp(
    userId: string,
    purpose: 'verify_email' | 'reset_password',
  ): Promise<StoredOtp | null> {
    const row = await this.db
      .selectFrom('one_time_codes')
      .selectAll()
      .where('user_id', '=', toBuf(userId))
      .where('purpose', '=', purpose)
      .where('consumed_at', 'is', null)
      .orderBy('created_at', 'desc')
      .executeTakeFirst();
    if (!row) return null;
    return {
      id: bytesToUuid(row.id),
      userId: bytesToUuid(row.user_id),
      purpose: row.purpose,
      codeHash: row.code_hash,
      attempts: row.attempts,
      expiresAt: row.expires_at,
      consumedAt: row.consumed_at,
    };
  }

  async incrementOtpAttempts(otpId: string): Promise<void> {
    await this.db
      .updateTable('one_time_codes')
      .set((eb) => ({ attempts: eb('attempts', '+', 1) }))
      .where('id', '=', toBuf(otpId))
      .execute();
  }

  async consumeOtp(otpId: string, consumedAt: Date): Promise<void> {
    await this.db
      .updateTable('one_time_codes')
      .set({ consumed_at: consumedAt })
      .where('id', '=', toBuf(otpId))
      .execute();
  }

  async insertRefreshToken(
    token: Omit<StoredRefreshToken, 'revokedAt' | 'replacedBy'>,
  ): Promise<void> {
    await this.db
      .insertInto('refresh_tokens')
      .values({
        id: toBuf(token.id),
        user_id: toBuf(token.userId),
        device_id: toBuf(token.deviceId),
        family_id: toBuf(token.familyId),
        token_hash: token.tokenHash,
        expires_at: token.expiresAt,
        revoked_at: null,
        replaced_by: null,
        created_at: new Date(),
      })
      .execute();
  }

  async findRefreshTokenByHash(tokenHash: string): Promise<StoredRefreshToken | null> {
    const row = await this.db
      .selectFrom('refresh_tokens')
      .selectAll()
      .where('token_hash', '=', tokenHash)
      .executeTakeFirst();
    if (!row) return null;
    return {
      id: bytesToUuid(row.id),
      userId: bytesToUuid(row.user_id),
      deviceId: bytesToUuid(row.device_id),
      familyId: bytesToUuid(row.family_id),
      tokenHash: row.token_hash,
      expiresAt: row.expires_at,
      revokedAt: row.revoked_at,
      replacedBy: row.replaced_by ? bytesToUuid(row.replaced_by) : null,
    };
  }

  async rotateRefreshToken(
    oldTokenId: string,
    newToken: Omit<StoredRefreshToken, 'revokedAt' | 'replacedBy'>,
    now: Date,
  ): Promise<void> {
    await this.db.transaction().execute(async (tx) => {
      await tx
        .updateTable('refresh_tokens')
        .set({ revoked_at: now, replaced_by: toBuf(newToken.id) })
        .where('id', '=', toBuf(oldTokenId))
        .execute();

      await tx
        .insertInto('refresh_tokens')
        .values({
          id: toBuf(newToken.id),
          user_id: toBuf(newToken.userId),
          device_id: toBuf(newToken.deviceId),
          family_id: toBuf(newToken.familyId),
          token_hash: newToken.tokenHash,
          expires_at: newToken.expiresAt,
          revoked_at: null,
          replaced_by: null,
          created_at: now,
        })
        .execute();
    });
  }

  async revokeRefreshFamily(familyId: string, now: Date): Promise<void> {
    await this.db
      .updateTable('refresh_tokens')
      .set({ revoked_at: now })
      .where('family_id', '=', toBuf(familyId))
      .where('revoked_at', 'is', null)
      .execute();
  }

  async revokeAllUserRefreshTokens(userId: string, now: Date): Promise<void> {
    await this.db
      .updateTable('refresh_tokens')
      .set({ revoked_at: now })
      .where('user_id', '=', toBuf(userId))
      .where('revoked_at', 'is', null)
      .execute();
  }

  async appendAuditEvent(input: {
    userId: string | null;
    eventType: string;
    ipHash: string | null;
    userAgent: string | null;
    meta?: Record<string, unknown>;
  }): Promise<void> {
    await this.db
      .insertInto('audit_log')
      .values({
        user_id: input.userId ? toBuf(input.userId) : null,
        event_type: input.eventType,
        ip_hash: input.ipHash,
        user_agent: input.userAgent?.slice(0, 255) ?? null,
        meta_json: input.meta ? JSON.stringify(input.meta) : null,
        created_at: new Date(),
      })
      .execute();
  }
}
