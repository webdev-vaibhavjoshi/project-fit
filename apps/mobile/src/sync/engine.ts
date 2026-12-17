/**
 * @file Offline-first outbox sync engine with exponential backoff, jitter, LWW pull, and lifecycle triggers.
 */
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';
import { ErrorCode, LOCAL_ANON_USER_ID, toAppError, type SyncMutation } from '@nutritrack/shared';
import type { SqliteExecutor } from '../db';
import { recomputeDailyRollup } from '../db';
import type { NutriTrackApiClient, SyncPullApiResult } from '../lib/api-client';
import { getOrCreateDeviceId, getSecret } from '../lib/keystore';
import { useSyncStore } from './sync-store';

interface OutboxRow extends Record<string, unknown> {
  id: string;
  entity: SyncMutation['entity'];
  entity_id: string;
  op: 'upsert' | 'delete';
  payload: string;
  client_mutation_id: string;
  attempts: number;
  next_retry_at: string;
  created_at: string;
}

interface SyncStateRow extends Record<string, unknown> {
  user_id: string | null;
  cursor: number;
  last_sync_at: string | null;
}

const MAX_BATCH = 50;
const FIFTEEN_MINUTES_MS = 15 * 60_000;

/**
 * Compute capped exponential backoff (1s -> 5min) plus +/-20% jitter.
 */
export function computeBackoffDelayMs(attempts: number, rand: () => number = Math.random): number {
  const base = Math.min(300_000, 1_000 * Math.pow(2, Math.min(attempts, 9)));
  const jitter = Math.round(base * 0.2 * (rand() * 2 - 1));
  return Math.max(500, base + jitter);
}

/**
 * Attach existing local guest data (`LOCAL_ANON_USER_ID`) to a newly signed-in `userId`
 * and mark sync_state so all local records upload cleanly.
 */
export async function attachLocalDataToUser(db: SqliteExecutor, newUserId: string): Promise<void> {
  const tables = [
    'user_profiles',
    'user_settings',
    'user_goals',
    'reminders',
    'meals',
    'meal_items',
    'water_logs',
    'weight_logs',
    'step_logs',
    'user_milestones',
    'daily_rollups',
  ];
  await db.transaction(async (tx) => {
    for (const table of tables) {
      await tx.run(`UPDATE ${table} SET user_id = ? WHERE user_id = ?`, [
        newUserId,
        LOCAL_ANON_USER_ID,
      ]);
    }
    await tx.run(`UPDATE foods SET owner_user_id = ? WHERE owner_user_id = ?`, [
      newUserId,
      LOCAL_ANON_USER_ID,
    ]);
    await tx.run(`UPDATE sync_state SET user_id = ? WHERE id = 1`, [newUserId]);
  });
}

/**
 * Offline-first sync engine orchestrating outbox push and cursor-ordered pull.
 */
export class SyncEngine {
  private timerId: number | null = null;
  private syncing = false;
  private cleanupListeners: Array<() => void> = [];

  constructor(
    private readonly db: SqliteExecutor,
    private readonly api: NutriTrackApiClient,
    private readonly getOnline: () => boolean = () =>
      typeof navigator !== 'undefined' ? navigator.onLine : true,
  ) {}

  /**
   * Register foreground, connectivity-regained, and 15-minute sync triggers.
   */
  public start(): void {
    if (this.timerId !== null) return;

    this.timerId = window.setInterval(() => {
      void this.syncNow();
    }, FIFTEEN_MINUTES_MS);

    if (typeof window !== 'undefined') {
      const onOnline = (): void => {
        void this.syncNow();
      };
      const onOffline = (): void => {
        useSyncStore.getState().setStatus({ status: 'offline' });
      };
      const onVisibilityChange = (): void => {
        if (document.visibilityState === 'visible') void this.syncNow();
      };
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
      document.addEventListener('visibilitychange', onVisibilityChange);
      this.cleanupListeners.push(() => {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
        document.removeEventListener('visibilitychange', onVisibilityChange);
      });
    }

    // Trigger immediate foreground sync pass when opening the app.
    void this.syncNow();

    if (Capacitor.isNativePlatform()) {
      void App.addListener('appStateChange', ({ isActive }) => {
        if (isActive) void this.syncNow();
      }).then((handle) => {
        this.cleanupListeners.push(() => void handle.remove());
      });

      void Network.addListener('networkStatusChange', (status) => {
        if (status.connected) {
          void this.syncNow();
        } else {
          useSyncStore.getState().setStatus({ status: 'offline' });
        }
      }).then((handle) => {
        this.cleanupListeners.push(() => void handle.remove());
      });
    }
  }

  public stop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    for (const clean of this.cleanupListeners) clean();
    this.cleanupListeners = [];
  }

  /**
   * Flush due outbox batches and pull server changes if authenticated & online.
   */
  public async syncNow(nowMs: number = Date.now()): Promise<void> {
    if (this.syncing) return;

    const pendingRows = await this.db.query<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM outbox');
    const pendingCount = Number(pendingRows[0]?.cnt ?? 0);

    const token = await getSecret('access_token');
    if (!token) {
      useSyncStore.getState().setStatus({ status: 'idle', pendingCount });
      return;
    }

    if (!this.getOnline()) {
      useSyncStore.getState().setStatus({ status: 'offline', pendingCount });
      return;
    }

    this.syncing = true;
    useSyncStore.getState().setStatus({ status: 'syncing', pendingCount, lastError: null });

    try {
      await this.pushReadyOutbox(nowMs);
      await this.pullRemoteChanges();

      const afterRows = await this.db.query<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM outbox');
      const remaining = Number(afterRows[0]?.cnt ?? 0);
      const syncedAt = new Date().toISOString();

      await this.db.run(
        "UPDATE sync_state SET status = 'idle', last_sync_at = ?, last_error = NULL WHERE id = 1",
        [syncedAt],
      );
      useSyncStore.getState().setStatus({
        status: 'synced',
        pendingCount: remaining,
        lastSyncAt: syncedAt,
        lastError: null,
        sessionExpired: false,
      });
    } catch (err) {
      const appErr = toAppError(err);
      if (
        appErr.code === ErrorCode.UNAUTHORIZED ||
        appErr.code === ErrorCode.REFRESH_REUSE_DETECTED
      ) {
        await this.db.run("UPDATE sync_state SET status = 'error', last_error = ? WHERE id = 1", [
          appErr.message,
        ]);
        useSyncStore.getState().setStatus({
          status: 'error',
          lastError: appErr.message,
          sessionExpired: true,
        });
      } else if (appErr.code === ErrorCode.OFFLINE) {
        useSyncStore.getState().setStatus({ status: 'offline' });
      } else {
        await this.db.run("UPDATE sync_state SET status = 'error', last_error = ? WHERE id = 1", [
          appErr.message,
        ]);
        useSyncStore.getState().setStatus({ status: 'error', lastError: appErr.message });
      }
    } finally {
      this.syncing = false;
    }
  }

  private async pushReadyOutbox(nowMs: number): Promise<void> {
    const deviceId = await getOrCreateDeviceId();
    const nowIso = new Date(nowMs).toISOString();

    while (true) {
      const batch = await this.db.query<OutboxRow>(
        `SELECT * FROM outbox
         WHERE next_retry_at <= ?
         ORDER BY created_at ASC
         LIMIT ?`,
        [nowIso, MAX_BATCH],
      );
      if (batch.length === 0) break;

      const mutations: SyncMutation[] = batch.map((row) => {
        const parsed = JSON.parse(row.payload) as Record<string, unknown>;
        return {
          clientMutationId: row.client_mutation_id,
          entity: row.entity,
          entityId: row.entity_id,
          op: row.op,
          updatedAt: String(parsed['updatedAt'] ?? row.created_at),
          deletedAt: row.op === 'delete' ? String(parsed['deletedAt'] ?? nowIso) : null,
          version: Number(parsed['version'] ?? 1),
          deviceId: String(parsed['deviceId'] ?? deviceId),
          payload: parsed,
        };
      });

      try {
        const response = await this.api.pushMutations(mutations);
        const ackedIds = new Set(response.results.map((r) => r.clientMutationId));
        await this.db.transaction(async (tx) => {
          for (const row of batch) {
            if (ackedIds.has(row.client_mutation_id)) {
              await tx.run('DELETE FROM outbox WHERE id = ?', [row.id]);
            }
          }
        });
      } catch (err) {
        const appErr = toAppError(err);
        if (
          appErr.code === ErrorCode.UNAUTHORIZED ||
          appErr.code === ErrorCode.REFRESH_REUSE_DETECTED
        ) {
          throw appErr;
        }
        await this.db.transaction(async (tx) => {
          for (const row of batch) {
            const nextAttempts = Number(row.attempts) + 1;
            const retryAt = new Date(nowMs + computeBackoffDelayMs(nextAttempts)).toISOString();
            await tx.run(
              'UPDATE outbox SET attempts = ?, next_retry_at = ?, last_error = ? WHERE id = ?',
              [nextAttempts, retryAt, appErr.message, row.id],
            );
          }
        });
        throw appErr;
      }
    }
  }

  private async pullRemoteChanges(): Promise<void> {
    const [state] = await this.db.query<SyncStateRow>('SELECT * FROM sync_state WHERE id = 1');
    let cursor = Number(state?.cursor ?? 0);
    const activeUserId = state?.user_id ?? LOCAL_ANON_USER_ID;

    while (true) {
      const res: SyncPullApiResult = await this.api.pullChanges(cursor, 200);
      if (res.changes.length === 0) break;

      await this.db.transaction(async (tx) => {
        const affectedDates = new Set<string>();
        for (const ch of res.changes) {
          if (ch.op === 'delete') {
            const table = this.entityToTable(ch.entity);
            if (table) {
              // Respect LWW: do not overwrite if a pending local mutation exists for the same entity.
              const pending = await tx.query<{ id: string }>(
                'SELECT id FROM outbox WHERE entity = ? AND entity_id = ? LIMIT 1',
                [ch.entity, ch.entityId],
              );
              if (pending.length === 0) {
                const pkCol =
                  ch.entity === 'profile' || ch.entity === 'settings' ? 'user_id' : 'id';
                await tx.run(
                  `UPDATE ${table} SET deleted_at = ?, updated_at = ? WHERE ${pkCol} = ? AND updated_at <= ?`,
                  [ch.changedAt, ch.changedAt, ch.entityId, ch.changedAt],
                );
                if (
                  table === 'meals' ||
                  table === 'water_logs' ||
                  table === 'weight_logs' ||
                  table === 'step_logs'
                ) {
                  const dateRows = await tx.query<{ local_date: string }>(
                    `SELECT local_date FROM ${table} WHERE id = ?`,
                    [ch.entityId],
                  );
                  if (dateRows[0]?.local_date) affectedDates.add(dateRows[0].local_date);
                }
              }
            }
          }
        }
        for (const dt of affectedDates) {
          await recomputeDailyRollup(tx, activeUserId, dt);
        }
        await tx.run('UPDATE sync_state SET cursor = ? WHERE id = 1', [res.nextCursor]);
      });

      cursor = res.nextCursor;
      if (!res.hasMore) break;
    }
  }

  private entityToTable(entity: SyncMutation['entity']): string | null {
    const map: Record<SyncMutation['entity'], string> = {
      profile: 'user_profiles',
      settings: 'user_settings',
      goals: 'user_goals',
      reminders: 'reminders',
      foods: 'foods',
      food_aliases: 'food_aliases',
      meals: 'meals',
      meal_items: 'meal_items',
      water_logs: 'water_logs',
      weight_logs: 'weight_logs',
      step_logs: 'step_logs',
      milestones: 'user_milestones',
    };
    return map[entity] ?? null;
  }
}
