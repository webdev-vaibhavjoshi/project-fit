/**
 * @file Parameterized SQLite repository for complete domain JSON backup export, restore (merge/replace), and purge.
 */
import { LOCAL_ANON_USER_ID, uuidv7 } from '@nutritrack/shared';
import { getDatabase, recomputeDailyRollup, type SqliteExecutor } from '../../../db';

export interface NutriTrackBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  userId: string;
  meals: Array<Record<string, unknown>>;
  mealItems: Array<Record<string, unknown>>;
  waterLogs: Array<Record<string, unknown>>;
  weightLogs: Array<Record<string, unknown>>;
  stepLogs: Array<Record<string, unknown>>;
  foods: Array<Record<string, unknown>>;
  rollups: Array<Record<string, unknown>>;
  goals: Array<Record<string, unknown>>;
}

/**
 * Export all active domain tables for backup or 3-tab Excel sheet generation.
 */
export async function exportLocalBackupSnapshot(
  userId: string = LOCAL_ANON_USER_ID,
  db?: SqliteExecutor,
): Promise<NutriTrackBackupPayload> {
  const exec = db ?? (await getDatabase());
  const [meals, mealItems, waterLogs, weightLogs, stepLogs, foods, rollups, goals] =
    await Promise.all([
      exec.query(
        'SELECT * FROM meals WHERE user_id = ? AND deleted_at IS NULL ORDER BY local_date DESC',
        [userId],
      ),
      exec.query('SELECT * FROM meal_items WHERE user_id = ? AND deleted_at IS NULL', [userId]),
      exec.query(
        'SELECT * FROM water_logs WHERE user_id = ? AND deleted_at IS NULL ORDER BY local_date DESC',
        [userId],
      ),
      exec.query(
        'SELECT * FROM weight_logs WHERE user_id = ? AND deleted_at IS NULL ORDER BY local_date DESC',
        [userId],
      ),
      exec.query(
        'SELECT * FROM step_logs WHERE user_id = ? AND deleted_at IS NULL ORDER BY local_date DESC',
        [userId],
      ),
      exec.query(
        'SELECT * FROM foods WHERE owner_user_id = ? AND deleted_at IS NULL ORDER BY name ASC',
        [userId],
      ),
      exec.query('SELECT * FROM daily_rollups WHERE user_id = ? ORDER BY local_date DESC', [
        userId,
      ]),
      exec.query('SELECT * FROM user_goals WHERE user_id = ? AND deleted_at IS NULL', [userId]),
    ]);

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    userId,
    meals,
    mealItems,
    waterLogs,
    weightLogs,
    stepLogs,
    foods,
    rollups,
    goals,
  };
}

/**
 * Restore backup JSON payload either in `merge` or `replace` mode atomically.
 */
export async function restoreLocalBackupSnapshot(
  payload: NutriTrackBackupPayload,
  mode: 'merge' | 'replace',
  targetUserId: string = LOCAL_ANON_USER_ID,
  db?: SqliteExecutor,
): Promise<{ importedMeals: number; importedWeights: number }> {
  const exec = db ?? (await getDatabase());
  const touchedDates = new Set<string>();
  let importedMeals = 0;
  let importedWeights = 0;

  await exec.transaction(async (tx) => {
    if (mode === 'replace') {
      for (const tbl of [
        'meal_items',
        'meals',
        'water_logs',
        'weight_logs',
        'step_logs',
        'daily_rollups',
      ]) {
        await tx.run(`DELETE FROM ${tbl} WHERE user_id = ?`, [targetUserId]);
      }
    }

    for (const m of payload.meals) {
      const id = String(m['id'] ?? uuidv7());
      const dateStr = String(m['local_date'] ?? m['localDate'] ?? '');
      if (!dateStr) continue;
      await tx.run(
        `INSERT OR REPLACE INTO meals (
          id, user_id, local_date, tz_offset_min, logged_at, slot, title, source,
          total_kcal, total_protein_g, total_carbs_g, total_fat_g, notes,
          version, device_id, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          id,
          targetUserId,
          dateStr,
          Number(m['tz_offset_min'] ?? 0),
          String(m['logged_at'] ?? `${dateStr}T12:00:00.000Z`),
          String(m['slot'] ?? 'lunch'),
          String(m['title'] ?? 'Restored meal'),
          String(m['source'] ?? 'manual'),
          Math.round(Number(m['total_kcal'] ?? 0)),
          Number(m['total_protein_g'] ?? 0),
          Number(m['total_carbs_g'] ?? 0),
          Number(m['total_fat_g'] ?? 0),
          String(m['notes'] ?? ''),
          Number(m['version'] ?? 1),
          String(m['device_id'] ?? uuidv7()),
          String(m['created_at'] ?? new Date().toISOString()),
          String(m['updated_at'] ?? new Date().toISOString()),
        ],
      );
      touchedDates.add(dateStr);
      importedMeals += 1;
    }

    for (const w of payload.weightLogs) {
      const id = String(w['id'] ?? uuidv7());
      const dateStr = String(w['local_date'] ?? '');
      if (!dateStr) continue;
      await tx.run(
        `INSERT OR REPLACE INTO weight_logs (
          id, user_id, local_date, tz_offset_min, logged_at, weight_kg, notes,
          version, device_id, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          id,
          targetUserId,
          dateStr,
          Number(w['tz_offset_min'] ?? 0),
          String(w['logged_at'] ?? `${dateStr}T08:00:00.000Z`),
          Number(w['weight_kg'] ?? 75),
          String(w['notes'] ?? ''),
          Number(w['version'] ?? 1),
          String(w['device_id'] ?? uuidv7()),
          String(w['created_at'] ?? new Date().toISOString()),
          String(w['updated_at'] ?? new Date().toISOString()),
        ],
      );
      touchedDates.add(dateStr);
      importedWeights += 1;
    }

    for (const wa of payload.waterLogs) {
      const id = String(wa['id'] ?? uuidv7());
      const dateStr = String(wa['local_date'] ?? '');
      if (!dateStr) continue;
      await tx.run(
        `INSERT OR REPLACE INTO water_logs (
          id, user_id, local_date, tz_offset_min, logged_at, amount_ml, label,
          version, device_id, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          id,
          targetUserId,
          dateStr,
          Number(wa['tz_offset_min'] ?? 0),
          String(wa['logged_at'] ?? `${dateStr}T12:00:00.000Z`),
          Number(wa['amount_ml'] ?? 250),
          String(wa['label'] ?? ''),
          Number(wa['version'] ?? 1),
          String(wa['device_id'] ?? uuidv7()),
          String(wa['created_at'] ?? new Date().toISOString()),
          String(wa['updated_at'] ?? new Date().toISOString()),
        ],
      );
      touchedDates.add(dateStr);
    }

    for (const st of payload.stepLogs) {
      const id = String(st['id'] ?? uuidv7());
      const dateStr = String(st['local_date'] ?? '');
      if (!dateStr) continue;
      await tx.run(
        `INSERT OR REPLACE INTO step_logs (
          id, user_id, local_date, tz_offset_min, logged_at, steps, source, notes,
          version, device_id, created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          id,
          targetUserId,
          dateStr,
          Number(st['tz_offset_min'] ?? 0),
          String(st['logged_at'] ?? `${dateStr}T18:00:00.000Z`),
          Number(st['steps'] ?? 0),
          String(st['source'] ?? 'manual'),
          String(st['notes'] ?? ''),
          Number(st['version'] ?? 1),
          String(st['device_id'] ?? uuidv7()),
          String(st['created_at'] ?? new Date().toISOString()),
          String(st['updated_at'] ?? new Date().toISOString()),
        ],
      );
      touchedDates.add(dateStr);
    }

    for (const dateStr of touchedDates) {
      await recomputeDailyRollup(tx, targetUserId, dateStr);
    }
  });

  return { importedMeals, importedWeights };
}

/**
 * Permanently wipe all local domain data for `userId` (used during full account deletion).
 */
export async function wipeAllLocalUserData(
  userId: string = LOCAL_ANON_USER_ID,
  db?: SqliteExecutor,
): Promise<void> {
  const exec = db ?? (await getDatabase());
  await exec.transaction(async (tx) => {
    for (const tbl of [
      'meal_items',
      'meals',
      'water_logs',
      'weight_logs',
      'step_logs',
      'user_goals',
      'user_settings',
      'user_profiles',
      'reminders',
      'user_milestones',
      'daily_rollups',
      'outbox',
    ]) {
      await tx.run(
        tbl === 'outbox' ? 'DELETE FROM outbox' : `DELETE FROM ${tbl} WHERE user_id = ?`,
        tbl === 'outbox' ? [] : [userId],
      );
    }
    await tx.run('DELETE FROM foods WHERE owner_user_id = ?', [userId]);
    await tx.run(
      "UPDATE sync_state SET user_id = NULL, cursor = 0, last_sync_at = NULL, status = 'idle' WHERE id = 1",
    );
  });
}
