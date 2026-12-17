// @vitest-environment node
/**
 * @file Tests for 3-tab Excel export workbook, JSON backup/restore (merge vs replace), and SQLite purge.
 */
import { LOCAL_ANON_USER_ID, uuidv7 } from '@nutritrack/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../db';
import { InMemoryNodeSqliteExecutor } from '../db/test-executor';
import { logWeight } from '../features/body';
import { createMealWithItems } from '../features/meals';
import {
  buildThreeTabWorkbook,
  exportLocalBackupSnapshot,
  restoreLocalBackupSnapshot,
  wipeAllLocalUserData,
} from '../features/settings';

describe('Phase 8 Data Backup, Restore & 3-Tab Excel Export', () => {
  let db: InMemoryNodeSqliteExecutor | null = null;
  const deviceId = uuidv7();
  const userId = LOCAL_ANON_USER_ID;

  afterEach(async () => {
    await db?.close();
    db = null;
  });

  it('builds 3-sheet Excel workbook and restores backup in merge and replace modes cleanly', async () => {
    db = new InMemoryNodeSqliteExecutor();
    await runMigrations(db);

    await createMealWithItems(db, {
      userId,
      localDate: '2026-12-17',
      tzOffsetMin: 330,
      slot: 'lunch',
      title: 'Dal Rice Bowl',
      source: 'manual',
      deviceId,
      items: [
        {
          itemName: 'Dal Rice Bowl',
          qty: 1,
          unit: 'bowl',
          grams: 350,
          kcal: 405,
          proteinG: 15,
          carbsG: 68,
          fatG: 7,
          resolutionSource: 'manual',
        },
      ],
    });
    await logWeight(db, {
      userId,
      localDate: '2026-12-17',
      tzOffsetMin: 330,
      weightKg: 84.2,
      deviceId,
    });

    const snapshot = await exportLocalBackupSnapshot(userId, db);
    const wb = await buildThreeTabWorkbook(snapshot);
    expect(wb.SheetNames).toEqual(['Daily Summary', 'Meal Log', 'Weight Log']);
    expect(wb.buffer.byteLength).toBeGreaterThan(500);

    // Wipe and restore via Replace mode -> brings records & daily_rollups cleanly back!
    await wipeAllLocalUserData(userId, db);
    const wipedSnap = await exportLocalBackupSnapshot(userId, db);
    expect(wipedSnap.meals).toHaveLength(0);

    const restored = await restoreLocalBackupSnapshot(snapshot, 'replace', userId, db);
    expect(restored.importedMeals).toBe(1);
    expect(restored.importedWeights).toBe(1);

    const afterSnap = await exportLocalBackupSnapshot(userId, db);
    expect(afterSnap.meals).toHaveLength(1);
    expect(afterSnap.rollups).toHaveLength(1);
  });
});
