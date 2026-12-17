/**
 * @file Local SQLite repository for auth bootstrap, IndexedDB migration, and guest account linking.
 */
import { LOCAL_ANON_USER_ID } from '@nutritrack/shared';
import { getDatabase, migrateLegacyIndexedDbOnce, seedGlobalFoods } from '../../../db';
import { getOrCreateDeviceId } from '../../../lib/keystore';

interface ProfileCheckRow extends Record<string, unknown> {
  user_id: string;
}

/**
 * Initialize encrypted SQLite, seed built-in foods, migrate legacy IndexedDB, and check onboarding.
 */
export async function bootstrapLocalDatabase(userId: string): Promise<{ onboarded: boolean }> {
  const db = await getDatabase();
  const deviceId = await getOrCreateDeviceId();
  await seedGlobalFoods(db, deviceId);
  await migrateLegacyIndexedDbOnce(db, userId);

  const rows = await db.query<ProfileCheckRow>(
    'SELECT user_id FROM user_profiles WHERE user_id = ? AND deleted_at IS NULL LIMIT 1',
    [userId],
  );
  return { onboarded: rows.length > 0 };
}

/**
 * Reassign any anonymous local-only records (`LOCAL_ANON_USER_ID`) to a signed-in userId.
 */
export async function reassignLocalRecordsToUser(
  realUserId: string,
): Promise<{ onboarded: boolean }> {
  const db = await getDatabase();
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
        realUserId,
        LOCAL_ANON_USER_ID,
      ]);
    }
    await tx.run('UPDATE foods SET owner_user_id = ? WHERE owner_user_id = ?', [
      realUserId,
      LOCAL_ANON_USER_ID,
    ]);
    await tx.run('UPDATE sync_state SET user_id = ? WHERE id = 1', [realUserId]);
  });

  const rows = await db.query<ProfileCheckRow>(
    'SELECT user_id FROM user_profiles WHERE user_id = ? AND deleted_at IS NULL LIMIT 1',
    [realUserId],
  );
  return { onboarded: rows.length > 0 };
}

/**
 * Check whether onboarding profile exists for the active userId.
 */
export async function hasCompletedOnboarding(userId: string): Promise<boolean> {
  const db = await getDatabase();
  const rows = await db.query<ProfileCheckRow>(
    'SELECT user_id FROM user_profiles WHERE user_id = ? AND deleted_at IS NULL LIMIT 1',
    [userId],
  );
  return rows.length > 0;
}
