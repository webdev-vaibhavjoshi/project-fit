// @vitest-environment node
/**
 * @file Integration tests for SyncEngine: guest local mode, outbox push, backoff retries, and LWW pull.
 */
import { LOCAL_ANON_USER_ID, uuidv7 } from '@nutritrack/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runMigrations } from '../db';
import { InMemoryNodeSqliteExecutor } from '../db/test-executor';
import { logWater } from '../features/body';
import { NutriTrackApiClient } from '../lib/api-client';
import { attachLocalDataToUser, computeBackoffDelayMs, SyncEngine } from './engine';
import { useSyncStore } from './sync-store';

describe('SyncEngine offline-first behavior', () => {
  let db: InMemoryNodeSqliteExecutor | null = null;
  const deviceId = uuidv7();

  afterEach(async () => {
    await db?.close();
    db = null;
  });

  it('computes exponential backoff with bounded jitter', () => {
    expect(computeBackoffDelayMs(0, () => 0.5)).toBe(1000);
    expect(computeBackoffDelayMs(3, () => 0.5)).toBe(8000);
    expect(computeBackoffDelayMs(20, () => 0.5)).toBe(300_000);
  });

  it('queues mutations locally for anonymous users, retries on error with backoff, and respects LWW on pull', async () => {
    db = new InMemoryNodeSqliteExecutor();
    await runMigrations(db);

    const w = await logWater(db, {
      userId: LOCAL_ANON_USER_ID,
      localDate: '2026-12-17',
      tzOffsetMin: 330,
      amountMl: 500,
      deviceId,
    });

    const realUserId = uuidv7();
    await attachLocalDataToUser(db, realUserId);

    const migratedWater = await db.query<{ user_id: string }>(
      'SELECT user_id FROM water_logs WHERE id = ?',
      [w.id],
    );
    expect(migratedWater[0]?.user_id).toBe(realUserId);

    // Mock API client directly to test retry + LWW pull behavior cleanly in Node
    const api = new NutriTrackApiClient();
    const pushSpy = vi
      .spyOn(api, 'pushMutations')
      .mockRejectedValueOnce(new Error('Temporary 503'))
      .mockImplementationOnce(async (mutations) => ({
        results: mutations.map((m) => ({
          clientMutationId: m.clientMutationId,
          status: 'applied' as const,
        })),
      }));

    const pullSpy = vi.spyOn(api, 'pullChanges').mockResolvedValueOnce({
      changes: [
        {
          seq: 7,
          entity: 'water_logs',
          entityId: w.id,
          op: 'delete',
          payload: null,
          changedAt: '2099-01-01T00:00:00.000Z',
        },
      ],
      nextCursor: 7,
      hasMore: false,
    });

    // Inject fake token via keystore mock helper using globalThis localStorage or mock getSecret
    const keystoreMod = await import('../lib/keystore');
    vi.spyOn(keystoreMod, 'getSecret').mockImplementation(async (k) =>
      k === 'access_token' ? 'fake.jwt.token' : k === 'device_id' ? deviceId : null,
    );

    const engine = new SyncEngine(db, api, () => true);

    const baseMs = Date.now() + 5_000;

    // 1st attempt fails -> outbox row stays with attempts=1 & future next_retry_at
    await engine.syncNow(baseMs);
    const failedRows = await db.query<{ attempts: number }>('SELECT attempts FROM outbox');
    expect(failedRows[0]?.attempts).toBe(1);
    expect(useSyncStore.getState().status).toBe('error');

    // 2nd attempt after backoff window -> pushes outbox and applies remote tombstone cleanly!
    await engine.syncNow(baseMs + 600_000);
    expect(pushSpy).toHaveBeenCalledTimes(2);
    expect(pullSpy).toHaveBeenCalledTimes(1);

    const remainingOutbox = await db.query<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM outbox');
    expect(remainingOutbox[0]?.cnt).toBe(0);

    const deletedWater = await db.query<{ deleted_at: string | null }>(
      'SELECT deleted_at FROM water_logs WHERE id = ?',
      [w.id],
    );
    expect(deletedWater[0]?.deleted_at).toBe('2099-01-01T00:00:00.000Z');
    expect(useSyncStore.getState().status).toBe('synced');
  });
});
