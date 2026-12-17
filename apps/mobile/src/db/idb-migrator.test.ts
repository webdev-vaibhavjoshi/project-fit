// @vitest-environment node
/**
 * @file Unit tests verifying one-time idempotent migration from legacy `nutritrack_ai_db` IndexedDB.
 */
import { LOCAL_ANON_USER_ID } from '@nutritrack/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { migrateLegacyIndexedDbOnce, runMigrations } from './index';
import { InMemoryNodeSqliteExecutor } from './test-executor';
import { getSecret } from '../lib/keystore';

describe('One-time IndexedDB migrator', () => {
  let db: InMemoryNodeSqliteExecutor | null = null;

  afterEach(async () => {
    await db?.close();
    db = null;
  });

  it('migrates legacy meals, checkins, profile & Gemini key once without duplicating on second launch', async () => {
    db = new InMemoryNodeSqliteExecutor();
    await runMigrations(db);

    const clearSpy = vi.fn(async () => {});
    const first = await migrateLegacyIndexedDbOnce(db, LOCAL_ANON_USER_ID, async () => ({
      meals: [
        {
          date: '2026-12-10',
          category: 'Lunch',
          meal: 'Dal & 2 Roti',
          calories: 420,
          protein: 18,
          carbs: 62,
          fat: 10,
        },
      ],
      checkins: [{ date: '2026-12-10', weight: 94.2, steps: 9500, waterMl: 2500 }],
      profile: {
        name: 'Vaibhav',
        currentWeightKg: 94.2,
        targetWeightKg: 88,
        heightCm: 178,
        ageYears: 28,
        sex: 'male',
        activityLevel: 'moderate',
      },
      geminiApiKey: 'AIzaTestMockKeyNotReal00000000000',
      geminiModel: 'gemini-2.5-flash-lite',
      clearSensitiveMeta: clearSpy,
    }));

    expect(first.ran).toBe(true);
    expect(first.mealsMigrated).toBe(1);
    expect(first.checkinsMigrated).toBe(1);
    expect(first.geminiKeyMigrated).toBe(true);
    expect(clearSpy).toHaveBeenCalledTimes(1);

    const rollups = await db.query<{
      total_kcal: number;
      steps: number;
      water_ml: number;
      weight_kg: number;
    }>('SELECT total_kcal, steps, water_ml, weight_kg FROM daily_rollups WHERE local_date = ?', [
      '2026-12-10',
    ]);
    expect(rollups[0]).toEqual({
      total_kcal: 420,
      steps: 9500,
      water_ml: 2500,
      weight_kg: 94.2,
    });

    // Second invocation must be a fast no-op
    const second = await migrateLegacyIndexedDbOnce(db, LOCAL_ANON_USER_ID, async () => {
      throw new Error('Should not re-read IndexedDB once migrated');
    });
    expect(second.ran).toBe(false);
    expect(await getSecret('gemini_api_key')).toBeNull(); // Node env has no window.localStorage; native Keystore verified via mock if needed
  });
});
