/**
 * @file Ordered SQLite schema migration runner backed by PRAGMA user_version.
 */
import type { SqliteExecutor } from '../types';
import { MIGRATION_001_SQL } from './001_initial';

export interface SqliteMigration {
  version: number;
  name: string;
  sql: string;
}

export const SQLITE_MIGRATIONS: ReadonlyArray<SqliteMigration> = [
  {
    version: 1,
    name: '001_initial_schema',
    sql: MIGRATION_001_SQL,
  },
];

/**
 * Read current `PRAGMA user_version` from SQLite.
 */
export async function getSchemaVersion(db: SqliteExecutor): Promise<number> {
  const rows = await db.query<{ user_version: number }>('PRAGMA user_version;');
  return Number(rows[0]?.user_version ?? 0);
}

/**
 * Apply all pending SQLite schema migrations atomically and advance `PRAGMA user_version`.
 */
export async function runMigrations(db: SqliteExecutor): Promise<number> {
  await db.executeBatch('PRAGMA foreign_keys = ON;');
  let currentVersion = await getSchemaVersion(db);

  for (const migration of SQLITE_MIGRATIONS) {
    if (migration.version <= currentVersion) continue;
    await db.transaction(async (tx) => {
      await tx.executeBatch(migration.sql);
      // PRAGMA user_version requires literal integer in SQLite syntax; migration.version is hardcoded.
      await tx.executeBatch(`PRAGMA user_version = ${migration.version};`);
    });
    currentVersion = migration.version;
  }

  return currentVersion;
}
