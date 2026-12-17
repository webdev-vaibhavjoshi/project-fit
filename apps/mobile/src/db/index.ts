/**
 * @file Public barrel export for local SQLite database utilities.
 */
export { getDatabase, setDatabaseForTesting } from './client';
export {
  migrateLegacyIndexedDbOnce,
  readBrowserLegacyIndexedDb,
  type LegacyCheckinRecord,
  type LegacyIdbSnapshot,
  type LegacyMealRecord,
  type LegacyProfileMeta,
  type MigrationResult,
} from './idb-migrator';
export { getSchemaVersion, runMigrations } from './migrations';
export { enqueueOutboxMutation } from './outbox';
export { recomputeDailyRollup } from './rollups';
export { GLOBAL_SEED_FOODS, seedGlobalFoods, type SeedFoodSpec } from './seed/foods';
export type { OutboxMutationInput, SqlValue, SqliteExecutor } from './types';
