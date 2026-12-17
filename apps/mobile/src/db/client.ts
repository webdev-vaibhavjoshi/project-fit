/**
 * @file Singleton SQLite client manager initializing migrations and exposing transaction helpers.
 */
import { CapacitorSqliteExecutor } from './capacitor-executor';
import { runMigrations } from './migrations';
import type { SqliteExecutor } from './types';

let activeExecutor: SqliteExecutor | null = null;
let initPromise: Promise<SqliteExecutor> | null = null;

/**
 * Override the database executor in unit/integration tests before calling `getDatabase()`.
 */
export function setDatabaseForTesting(executor: SqliteExecutor | null): void {
  activeExecutor = executor;
  initPromise = null;
}

/**
 * Initialize (once) and return the migrated local SQLite executor.
 */
export async function getDatabase(): Promise<SqliteExecutor> {
  if (activeExecutor && initPromise === null) {
    // Ensure custom test executors also have migrations applied if uninitialized.
    initPromise = (async () => {
      await runMigrations(activeExecutor!);
      return activeExecutor!;
    })();
    return initPromise;
  }
  if (initPromise) return initPromise;

  const exec = new CapacitorSqliteExecutor();
  initPromise = (async () => {
    await runMigrations(exec);
    activeExecutor = exec;
    return exec;
  })();
  return initPromise;
}
