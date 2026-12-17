// @vitest-environment node
/**
 * @file Real SQLite integration tests for v1 schema migrations, CHECK constraints, and outbox.
 */
import { LOCAL_ANON_USER_ID, uuidv7 } from '@nutritrack/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { getDatabase, setDatabaseForTesting } from './client';
import { getSchemaVersion, runMigrations } from './migrations';
import { enqueueOutboxMutation } from './outbox';
import { InMemoryNodeSqliteExecutor } from './test-executor';

describe('SQLite v1 schema and outbox', () => {
  let db: InMemoryNodeSqliteExecutor | null = null;

  afterEach(async () => {
    setDatabaseForTesting(null);
    await db?.close();
    db = null;
  });

  it('applies v1 schema idempotently and advances PRAGMA user_version', async () => {
    db = new InMemoryNodeSqliteExecutor();
    setDatabaseForTesting(db);

    await getDatabase();
    expect(await getSchemaVersion(db)).toBe(1);

    // Re-running migrations should remain at v1 without error.
    expect(await runMigrations(db)).toBe(1);

    const syncRows = await db.query<{ id: number; status: string; cursor: number }>(
      'SELECT id, status, cursor FROM sync_state',
    );
    expect(syncRows).toEqual([{ id: 1, status: 'idle', cursor: 0 }]);
  });

  it('enforces CHECK constraints and foreign keys', async () => {
    db = new InMemoryNodeSqliteExecutor();
    await runMigrations(db);

    const now = new Date().toISOString();
    await expect(
      db.run(
        `INSERT INTO weight_logs (id, user_id, local_date, tz_offset_min, logged_at, weight_kg, notes, version, device_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
        [uuidv7(), LOCAL_ANON_USER_ID, '2026-12-17', 330, now, 10, '', uuidv7(), now, now],
      ),
    ).rejects.toThrow();

    await expect(
      db.run(
        `INSERT INTO meal_items (id, meal_id, user_id, item_name, qty, unit, grams, kcal, protein_g, carbs_g, fat_g, resolution_source, version, device_id, created_at, updated_at)
         VALUES (?, ?, ?, 'Oats', 1, 'bowl', 40, 150, 5, 27, 3, 'manual', 1, ?, ?, ?)`,
        [uuidv7(), uuidv7(), LOCAL_ANON_USER_ID, uuidv7(), now, now],
      ),
    ).rejects.toThrow();
  });

  it('enqueues outbox mutation inside a transaction', async () => {
    db = new InMemoryNodeSqliteExecutor();
    await runMigrations(db);
    const id = uuidv7();
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx.run(
        `INSERT INTO water_logs (id, user_id, local_date, tz_offset_min, logged_at, amount_ml, label, version, device_id, created_at, updated_at)
         VALUES (?, ?, '2026-12-17', 330, ?, 500, 'Bottle', 1, ?, ?, ?)`,
        [id, LOCAL_ANON_USER_ID, now, uuidv7(), now, now],
      );
      await enqueueOutboxMutation(tx, {
        entity: 'water_logs',
        entityId: id,
        op: 'upsert',
        payload: { id, amountMl: 500 },
      });
    });

    const outbox = await db.query<{ entity: string; entity_id: string }>(
      'SELECT entity, entity_id FROM outbox',
    );
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toEqual({ entity: 'water_logs', entity_id: id });
  });
});
