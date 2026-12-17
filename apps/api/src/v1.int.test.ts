/**
 * @file Full MySQL integration suite verifying Auth, Refresh Rotation/Reuse, OTP Limits, LWW Sync, Cursor Pull, Tombstones, Two-Device Conflicts & Account Purge.
 */
import { bytesToUuid, ErrorCode, uuidToBytes, uuidv7 } from '@nutritrack/shared';
import { GenericContainer, type StartedTestContainer } from 'testcontainers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMysqlClient, type MysqlClientHandle } from './db/client.js';
import { migrateToLatest } from './db/migrator.js';
import { MysqlAccountRepository } from './repositories/mysql-account-repository.js';
import { MysqlAuthRepository } from './repositories/mysql-auth-repository.js';
import { MysqlSyncRepository } from './repositories/mysql-sync-repository.js';
import { buildServer } from './server.js';

describe('API + MySQL 8.4 Integration Suite', () => {
  let container: StartedTestContainer | null = null;
  let client: MysqlClientHandle | null = null;

  beforeAll(async () => {
    const externalUrl = process.env.DATABASE_URL;
    if (!externalUrl) {
      container = await new GenericContainer('mysql:8.4')
        .withEnvironment({
          MYSQL_ROOT_PASSWORD: 'root',
          MYSQL_DATABASE: 'nutritrack',
        })
        .withExposedPorts(3306)
        .start();
    }

    const url =
      externalUrl ??
      `mysql://root:root@${container!.getHost()}:${container!.getMappedPort(3306)}/nutritrack`;
    client = createMysqlClient(url);
    await migrateToLatest(client.db);
  }, 120_000);

  afterAll(async () => {
    await client?.destroy();
    await container?.stop();
  });

  function createApp(onOtp?: (payload: { email: string; purpose: string; code: string }) => void) {
    if (!client) throw new Error('MySQL client not initialized');
    return buildServer({
      corsOrigin: 'http://localhost:5173',
      jwtSecret: 'integration-test-jwt-secret-min-32-chars!',
      otpPepper: 'integration-test-pepper',
      onDispatchOtp: onOtp,
      repositories: {
        auth: new MysqlAuthRepository(client.db),
        sync: new MysqlSyncRepository(client.db),
        account: new MysqlAccountRepository(client.db),
      },
    });
  }

  it('enforces OTP attempt limits and completes signup + email verification in MySQL', async () => {
    const dispatches: Array<{ email: string; code: string }> = [];
    const app = await createApp((p) => dispatches.push({ email: p.email, code: p.code }));

    const email = `otp_${uuidv7()}@example.com`;
    const deviceId = uuidv7();
    const signup = await app.inject({
      method: 'POST',
      url: '/v1/auth/signup',
      payload: {
        email,
        password: 'StrongPassword!2026',
        displayName: 'OTP Integration User',
      },
    });
    expect(signup.statusCode).toBe(201);
    const validCode = dispatches.find((d) => d.email === email)?.code;
    expect(validCode).toMatch(/^\d{6}$/);

    // Exhaust the 5 allowed incorrect OTP attempts.
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const bad = await app.inject({
        method: 'POST',
        url: '/v1/auth/verify-email',
        payload: {
          email,
          code: '000000',
          deviceId,
          platform: 'android',
          deviceName: 'Pixel 9',
          appVersion: '2.0.0',
        },
      });
      expect(bad.statusCode).toBe(400);
      expect(bad.json().error.code).toBe(ErrorCode.OTP_INVALID);
    }

    // 6th attempt must be rejected with OTP_LOCKED (429), even with the valid code.
    const locked = await app.inject({
      method: 'POST',
      url: '/v1/auth/verify-email',
      payload: {
        email,
        code: validCode!,
        deviceId,
        platform: 'android',
        deviceName: 'Pixel 9',
        appVersion: '2.0.0',
      },
    });
    expect(locked.statusCode).toBe(429);
    expect(locked.json().error.code).toBe(ErrorCode.OTP_LOCKED);

    // Clean up test user
    const userRow = await client!.db
      .selectFrom('users')
      .select(['id'])
      .where('email', '=', email)
      .executeTakeFirstOrThrow();
    await new MysqlAccountRepository(client!.db).purgeUserAccount(bytesToUuid(userRow.id));
    await app.close();
  });

  it('verifies login, refresh token rotation, and family revocation on reuse detection in MySQL', async () => {
    const dispatches: Array<{ email: string; code: string }> = [];
    const app = await createApp((p) => dispatches.push({ email: p.email, code: p.code }));

    const email = `rot_${uuidv7()}@example.com`;
    const deviceId = uuidv7();
    await app.inject({
      method: 'POST',
      url: '/v1/auth/signup',
      payload: {
        email,
        password: 'StrongPassword!2026',
        displayName: 'Rotation Tester',
      },
    });
    const otp = dispatches.find((d) => d.email === email)!.code;
    const verified = await app.inject({
      method: 'POST',
      url: '/v1/auth/verify-email',
      payload: {
        email,
        code: otp,
        deviceId,
        platform: 'android',
        deviceName: 'Pixel 9',
        appVersion: '2.0.0',
      },
    });
    expect(verified.statusCode).toBe(200);

    const login = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: {
        email,
        password: 'StrongPassword!2026',
        deviceId,
        platform: 'android',
        deviceName: 'Pixel 9',
        appVersion: '2.0.0',
      },
    });
    expect(login.statusCode).toBe(200);
    const session1 = login.json() as {
      userId: string;
      emailVerified: boolean;
      accessToken: string;
      refreshToken: string;
    };
    expect(session1.emailVerified).toBe(true);

    // Rotate legitimately -> token1 revoked + replaced, token2 active.
    const rotated = await app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: session1.refreshToken, deviceId },
    });
    expect(rotated.statusCode).toBe(200);
    const session2 = rotated.json() as { accessToken: string; refreshToken: string };
    expect(session2.refreshToken).not.toBe(session1.refreshToken);

    // Replay revoked token1 -> triggers REFRESH_REUSE_DETECTED & revokes family.
    const replay = await app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: session1.refreshToken, deviceId },
    });
    expect(replay.statusCode).toBe(401);
    expect(replay.json().error.code).toBe(ErrorCode.REFRESH_REUSE_DETECTED);

    // Resulting session2 in the same family must now fail too.
    const afterFamilyRevoke = await app.inject({
      method: 'POST',
      url: '/v1/auth/refresh',
      payload: { refreshToken: session2.refreshToken, deviceId },
    });
    expect(afterFamilyRevoke.statusCode).toBe(401);

    await app.inject({
      method: 'DELETE',
      url: '/v1/account',
      headers: { authorization: `Bearer ${session2.accessToken}` },
    });
    await app.close();
  });

  it('handles sync push idempotency, cursor pull, tombstones, two-device LWW conflicts & full account purge', async () => {
    const app = await createApp();
    const email = `sync_${uuidv7()}@example.com`;
    const deviceA = uuidv7();
    const deviceB = uuidv7();

    await app.inject({
      method: 'POST',
      url: '/v1/auth/signup',
      payload: {
        email,
        password: 'StrongPassword!2026',
        displayName: 'Sync Multi-Device',
      },
    });
    const loginA = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: {
        email,
        password: 'StrongPassword!2026',
        deviceId: deviceA,
        platform: 'android',
        deviceName: 'Pixel A',
        appVersion: '2.0.0',
      },
    });
    const { accessToken, userId } = loginA.json() as {
      accessToken: string;
      userId: string;
    };
    const authHeader = { authorization: `Bearer ${accessToken}` };

    // 1. Push idempotency (M1 sent twice)
    const waterId = uuidv7();
    const m1 = uuidv7();
    const pushFirst = await app.inject({
      method: 'POST',
      url: '/v1/sync/push',
      headers: authHeader,
      payload: {
        mutations: [
          {
            clientMutationId: m1,
            entity: 'water_logs',
            entityId: waterId,
            op: 'upsert',
            updatedAt: '2026-12-17T10:00:00.000Z',
            version: 1,
            deviceId: deviceA,
            payload: { amountMl: 350, localDate: '2026-12-17', tzOffsetMin: 330 },
          },
        ],
      },
    });
    expect(pushFirst.statusCode).toBe(200);
    expect(pushFirst.json().results[0].status).toBe('applied');

    const pushReplay = await app.inject({
      method: 'POST',
      url: '/v1/sync/push',
      headers: authHeader,
      payload: {
        mutations: [
          {
            clientMutationId: m1,
            entity: 'water_logs',
            entityId: waterId,
            op: 'upsert',
            updatedAt: '2026-12-17T10:00:00.000Z',
            version: 1,
            deviceId: deviceA,
            payload: { amountMl: 350, localDate: '2026-12-17', tzOffsetMin: 330 },
          },
        ],
      },
    });
    expect(pushReplay.statusCode).toBe(200);
    expect(pushReplay.json().results[0].status).toBe('duplicate');

    // 2. Two-device LWW conflict on weight_logs (Device B newer wins, stale Device A skipped)
    const weightId = uuidv7();
    const conflictPush = await app.inject({
      method: 'POST',
      url: '/v1/sync/push',
      headers: authHeader,
      payload: {
        mutations: [
          {
            clientMutationId: uuidv7(),
            entity: 'weight_logs',
            entityId: weightId,
            op: 'upsert',
            updatedAt: '2026-12-17T10:05:00.000Z',
            version: 2,
            deviceId: deviceB,
            payload: { weightKg: 81.4, localDate: '2026-12-17', notes: 'Device B newer' },
          },
          {
            clientMutationId: uuidv7(),
            entity: 'weight_logs',
            entityId: weightId,
            op: 'upsert',
            updatedAt: '2026-12-17T09:50:00.000Z',
            version: 1,
            deviceId: deviceA,
            payload: { weightKg: 83.0, localDate: '2026-12-17', notes: 'Device A stale' },
          },
        ],
      },
    });
    expect(conflictPush.statusCode).toBe(200);
    expect(conflictPush.json().results.map((r: { status: string }) => r.status)).toEqual([
      'applied',
      'skipped_older',
    ]);

    const weightRow = await client!.db
      .selectFrom('weight_logs')
      .select(['weight_kg'])
      .where('id', '=', Buffer.from(uuidToBytes(weightId)))
      .executeTakeFirstOrThrow();
    expect(Number(weightRow.weight_kg)).toBeCloseTo(81.4, 1);

    // 3. Tombstone delete + cursor-ordered pull
    const tombstonePush = await app.inject({
      method: 'POST',
      url: '/v1/sync/push',
      headers: authHeader,
      payload: {
        mutations: [
          {
            clientMutationId: uuidv7(),
            entity: 'water_logs',
            entityId: waterId,
            op: 'delete',
            updatedAt: '2026-12-17T10:10:00.000Z',
            deletedAt: '2026-12-17T10:10:00.000Z',
            version: 2,
            deviceId: deviceB,
            payload: {},
          },
        ],
      },
    });
    expect(tombstonePush.statusCode).toBe(200);
    expect(tombstonePush.json().results[0].status).toBe('applied');

    const deletedWater = await client!.db
      .selectFrom('water_logs')
      .select(['deleted_at'])
      .where('id', '=', Buffer.from(uuidToBytes(waterId)))
      .executeTakeFirstOrThrow();
    expect(deletedWater.deleted_at).not.toBeNull();

    const pullPage1 = await app.inject({
      method: 'GET',
      url: '/v1/sync/pull?cursor=0&limit=2',
      headers: authHeader,
    });
    expect(pullPage1.statusCode).toBe(200);
    const p1Body = pullPage1.json() as {
      changes: Array<{ seq: number; op: string; entityId: string }>;
      nextCursor: number;
      hasMore: boolean;
    };
    expect(p1Body.changes).toHaveLength(2);
    expect(p1Body.hasMore).toBe(true);

    const pullPage2 = await app.inject({
      method: 'GET',
      url: `/v1/sync/pull?cursor=${p1Body.nextCursor}&limit=10`,
      headers: authHeader,
    });
    expect(pullPage2.statusCode).toBe(200);
    const p2Body = pullPage2.json() as {
      changes: Array<{ op: string; entityId: string }>;
      nextCursor: number;
      hasMore: boolean;
    };
    expect(p2Body.changes.some((c) => c.entityId === waterId && c.op === 'delete')).toBe(true);
    expect(p2Body.hasMore).toBe(false);

    const pullCaughtUp = await app.inject({
      method: 'GET',
      url: `/v1/sync/pull?cursor=${p2Body.nextCursor}&limit=10`,
      headers: authHeader,
    });
    expect(pullCaughtUp.json().changes).toEqual([]);

    // 4. Full account deletion purge across all user tables
    const delRes = await app.inject({
      method: 'DELETE',
      url: '/v1/account',
      headers: authHeader,
    });
    expect(delRes.statusCode).toBe(204);

    const userBuf = Buffer.from(uuidToBytes(userId));
    const [remainingUsers, remainingWater, remainingWeights, remainingTokens, remainingChanges] =
      await Promise.all([
        client!.db.selectFrom('users').selectAll().where('id', '=', userBuf).execute(),
        client!.db.selectFrom('water_logs').selectAll().where('user_id', '=', userBuf).execute(),
        client!.db.selectFrom('weight_logs').selectAll().where('user_id', '=', userBuf).execute(),
        client!.db
          .selectFrom('refresh_tokens')
          .selectAll()
          .where('user_id', '=', userBuf)
          .execute(),
        client!.db.selectFrom('change_log').selectAll().where('user_id', '=', userBuf).execute(),
      ]);
    expect(remainingUsers).toEqual([]);
    expect(remainingWater).toEqual([]);
    expect(remainingWeights).toEqual([]);
    expect(remainingTokens).toEqual([]);
    expect(remainingChanges).toEqual([]);

    await app.close();
  });
});
