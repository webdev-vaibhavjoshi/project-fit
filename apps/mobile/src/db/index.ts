/**
 * @file Public barrel export for local SQLite database utilities.
 */
export { getDatabase, setDatabaseForTesting } from './client';
export { getSchemaVersion, runMigrations } from './migrations';
export { enqueueOutboxMutation } from './outbox';
export type { OutboxMutationInput, SqlValue, SqliteExecutor } from './types';
