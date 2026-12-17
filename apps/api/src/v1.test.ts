/**
 * @file End-to-end API route tests using Fastify inject() covering Auth, OTP, Refresh Rotation/Reuse, Sync LWW, Export & Delete.
 */
import { uuidv7 } from '@nutritrack/shared';
import { describe, expect, it } from 'vitest';
import type {
  AccountRepository,
  AuthRepository,
  StoredOtp,
  StoredRefreshToken,
  StoredUser,
  SyncChangeItem,
  SyncMutationRecord,
  SyncRepository,
} from './repositories/contracts.js';
import { buildServer } from './server.js';

function createInMemoryRepos(): {
  auth: AuthRepository;
  sync: SyncRepository;
  account: AccountRepository;
} {
  const users = new Map<string, StoredUser>();
  const otps: StoredOtp[] = [];
  const refreshTokens = new Map<string, StoredRefreshToken>();
  const changeLog: Array<SyncChangeItem & { userId: string }> = [];
  const latestTimestamp = new Map<string, number>();

  const auth: AuthRepository = {
    async findUserByEmail(email) {
      return [...users.values()].find((u) => u.email === email) ?? null;
    },
    async findUserById(id) {
      return users.get(id) ?? null;
    },
    async createUser(u) {
      const created: StoredUser = { ...u, emailVerifiedAt: null, status: 'active' };
      users.set(u.id, created);
      return created;
    },
    async markEmailVerified(userId, at) {
      const u = users.get(userId);
      if (u) u.emailVerifiedAt = at;
    },
    async updatePasswordHash(userId, hash) {
      const u = users.get(userId);
      if (u) u.passwordHash = hash;
    },
    async upsertDevice() {},
    async createOtp(otp) {
      otps.push({ ...otp, attempts: 0, consumedAt: null });
    },
    async findLatestActiveOtp(userId, purpose) {
      const matching = otps
        .filter((o) => o.userId === userId && o.purpose === purpose && o.consumedAt === null)
        .reverse();
      return matching[0] ?? null;
    },
    async incrementOtpAttempts(otpId) {
      const found = otps.find((o) => o.id === otpId);
      if (found) found.attempts += 1;
    },
    async consumeOtp(otpId, at) {
      const found = otps.find((o) => o.id === otpId);
      if (found) found.consumedAt = at;
    },
    async insertRefreshToken(tok) {
      refreshTokens.set(tok.id, { ...tok, revokedAt: null, replacedBy: null });
    },
    async findRefreshTokenByHash(hash) {
      return [...refreshTokens.values()].find((t) => t.tokenHash === hash) ?? null;
    },
    async rotateRefreshToken(oldId, nextTok, now) {
      const old = refreshTokens.get(oldId);
      if (old) {
        old.revokedAt = now;
        old.replacedBy = nextTok.id;
      }
      refreshTokens.set(nextTok.id, { ...nextTok, revokedAt: null, replacedBy: null });
    },
    async revokeRefreshFamily(familyId, now) {
      for (const tok of refreshTokens.values()) {
        if (tok.familyId === familyId && tok.revokedAt === null) tok.revokedAt = now;
      }
    },
    async revokeAllUserRefreshTokens(userId, now) {
      for (const tok of refreshTokens.values()) {
        if (tok.userId === userId && tok.revokedAt === null) tok.revokedAt = now;
      }
    },
    async appendAuditEvent() {},
  };

  const sync: SyncRepository = {
    async applyMutationLww(userId: string, m: SyncMutationRecord) {
      const key = `${userId}:${m.entity}:${m.entityId}`;
      const prevTs = latestTimestamp.get(key) ?? 0;
      const nextTs = m.updatedAt.getTime();
      if (nextTs < prevTs) {
        return { status: 'skipped_older', seq: null };
      }
      latestTimestamp.set(key, nextTs);
      const seq = changeLog.length + 1;
      changeLog.push({
        seq,
        userId,
        entity: m.entity,
        entityId: m.entityId,
        op: m.op,
        payload: m.payload,
        changedAt: m.updatedAt.toISOString(),
      });
      return { status: 'applied', seq };
    },
    async pullChangesSince(userId, cursor, limit) {
      const rows = changeLog.filter((c) => c.userId === userId && c.seq > cursor);
      const slice = rows.slice(0, limit);
      return {
        changes: slice.map(({ userId: _u, ...rest }) => rest),
        nextCursor: slice.length > 0 ? slice[slice.length - 1]!.seq : cursor,
        hasMore: rows.length > limit,
      };
    },
  };

  const account: AccountRepository = {
    async exportUserData(userId) {
      return { userId, changeCount: changeLog.filter((c) => c.userId === userId).length };
    },
    async purgeUserAccount(userId) {
      users.delete(userId);
    },
    async saveFeedback() {},
  };

  return { auth, sync, account };
}

describe('NutriTrack /v1 API routes', () => {
  it('completes signup, email OTP verification, login, refresh rotation & reuse attack revocation', async () => {
    const issuedOtps: Array<{ email: string; purpose: string; code: string }> = [];
    const repos = createInMemoryRepos();
    const app = await buildServer({
      corsOrigin: 'http://localhost:5173',
      jwtSecret: 'test-jwt-secret-must-be-at-least-32-chars!',
      otpPepper: 'test-pepper',
      repositories: repos,
      onDispatchOtp: (payload) => {
        issuedOtps.push(payload);
      },
    });

    const deviceId = uuidv7();
    const signUpRes = await app.inject({
      method: 'POST',
      url: '/v1/auth/signup',
      payload: {
        email: 'user@example.com',
        password: 'StrongPassword!2026',
        displayName: 'Test User',
      },
    });
    expect(signUpRes.statusCode).toBe(201);
    expect(issuedOtps).toHaveLength(1);

    // Wrong OTP attempt
    const badOtp = await app.inject({
      method: 'POST',
      url: '/v1/auth/verify-email',
      payload: { email: 'user@example.com', code: '000000', deviceId },
    });
    expect(badOtp.statusCode).toBe(400);

    // Valid OTP verification mints session
    const verifyRes = await app.inject({
      method: 'POST',
      url: '/v1/auth/verify-email',
      payload: { email: 'user@example.com', code: issuedOtps[0]!.code, deviceId },
    });
    expect(verifyRes.statusCode).toBe(200);
    const session1 = verifyRes.json() as { accessToken: string; refreshToken: string };
    expect(session1.accessToken).toBeTruthy();

    // Rotate refresh token legitimately
    const rotRes = await app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: session1.refreshToken, deviceId },
    });
    expect(rotRes.statusCode).toBe(200);
    const session2 = rotRes.json() as { accessToken: string; refreshToken: string };
    expect(session2.refreshToken).not.toBe(session1.refreshToken);

    // Reuse stolen old refreshToken -> triggers REFRESH_REUSE_DETECTED & revokes family!
    const reuseRes = await app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: session1.refreshToken, deviceId },
    });
    expect(reuseRes.statusCode).toBe(401);
    expect(reuseRes.json().error.code).toBe('REFRESH_REUSE_DETECTED');

    // Resulting new token in the compromised family is now revoked too
    const revokedFamilyRes = await app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: session2.refreshToken, deviceId },
    });
    expect(revokedFamilyRes.statusCode).toBe(401);

    await app.close();
  });

  it('handles LWW sync push/pull, export, feedback, and full account deletion', async () => {
    const repos = createInMemoryRepos();
    const app = await buildServer({
      corsOrigin: 'http://localhost:5173',
      jwtSecret: 'test-jwt-secret-must-be-at-least-32-chars!',
      otpPepper: 'test-pepper',
      repositories: repos,
    });

    const deviceId = uuidv7();
    await app.inject({
      method: 'POST',
      url: '/v1/auth/signup',
      payload: {
        email: 'sync@example.com',
        password: 'StrongPassword!2026',
        displayName: 'Sync Tester',
      },
    });
    const loginRes = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: {
        email: 'sync@example.com',
        password: 'StrongPassword!2026',
        deviceId,
        platform: 'web',
        deviceName: 'Chrome',
      },
    });
    const { accessToken } = loginRes.json() as { accessToken: string };
    const authHeader = { authorization: `Bearer ${accessToken}` };

    const entityId = uuidv7();
    const mutId = uuidv7();
    const push1 = await app.inject({
      method: 'POST',
      url: '/v1/sync/push',
      headers: authHeader,
      payload: {
        mutations: [
          {
            clientMutationId: mutId,
            entity: 'water_logs',
            entityId,
            op: 'upsert',
            updatedAt: '2026-12-17T10:00:00.000Z',
            version: 1,
            deviceId,
            payload: { amountMl: 500 },
          },
        ],
      },
    });
    expect(push1.statusCode).toBe(200);
    expect(push1.json().results[0].status).toBe('applied');

    // Duplicate mutation ID -> idempotent duplicate
    const dupPush = await app.inject({
      method: 'POST',
      url: '/v1/sync/push',
      headers: authHeader,
      payload: {
        mutations: [
          {
            clientMutationId: mutId,
            entity: 'water_logs',
            entityId,
            op: 'upsert',
            updatedAt: '2026-12-17T10:00:00.000Z',
            version: 1,
            deviceId,
            payload: { amountMl: 500 },
          },
        ],
      },
    });
    expect(dupPush.json().results[0].status).toBe('duplicate');

    // Older timestamp -> skipped_older
    const stalePush = await app.inject({
      method: 'POST',
      url: '/v1/sync/push',
      headers: authHeader,
      payload: {
        mutations: [
          {
            clientMutationId: uuidv7(),
            entity: 'water_logs',
            entityId,
            op: 'upsert',
            updatedAt: '2026-12-17T09:00:00.000Z',
            version: 1,
            deviceId,
            payload: { amountMl: 250 },
          },
        ],
      },
    });
    expect(stalePush.json().results[0].status).toBe('skipped_older');

    const pullRes = await app.inject({
      method: 'GET',
      url: '/v1/sync/pull?cursor=0',
      headers: authHeader,
    });
    expect(pullRes.statusCode).toBe(200);
    expect(pullRes.json().changes).toHaveLength(1);
    expect(pullRes.json().nextCursor).toBe(1);

    const exportRes = await app.inject({
      method: 'GET',
      url: '/v1/account/export',
      headers: authHeader,
    });
    expect(exportRes.statusCode).toBe(200);
    expect(exportRes.json().changeCount).toBe(1);

    const fbRes = await app.inject({
      method: 'POST',
      url: '/v1/feedback',
      headers: authHeader,
      payload: { category: 'feature', message: 'Great nutrition math!', appVersion: '2.0.0' },
    });
    expect(fbRes.statusCode).toBe(201);

    const delRes = await app.inject({
      method: 'DELETE',
      url: '/v1/account',
      headers: authHeader,
    });
    expect(delRes.statusCode).toBe(204);

    await app.close();
  });
});
