/**
 * @file Kysely Migrator runner for MySQL 8.4 database schema versions.
 */
import type { Kysely } from 'kysely';
import { Migrator, type Migration, type MigrationProvider } from 'kysely/migration';
import { migration001Initial } from './migrations/001_initial.js';
import type { Database } from './schema.js';

export const MYSQL_MIGRATIONS: Record<string, Migration> = {
  '001_initial': migration001Initial,
};

class StaticMigrationProvider implements MigrationProvider {
  async getMigrations(): Promise<Record<string, Migration>> {
    return MYSQL_MIGRATIONS;
  }
}

/**
 * Execute all pending Kysely MySQL migrations to latest.
 */
export async function migrateToLatest(db: Kysely<Database>): Promise<void> {
  const migrator = new Migrator({
    db: db as Kysely<unknown>,
    provider: new StaticMigrationProvider(),
  });
  const { error } = await migrator.migrateToLatest();
  if (error) {
    throw error;
  }
}

/**
 * Roll back all MySQL migrations down to zero (used by db:reset CLI).
 */
export async function migrateDownAll(db: Kysely<Database>): Promise<void> {
  const migrator = new Migrator({
    db: db as Kysely<unknown>,
    provider: new StaticMigrationProvider(),
  });
  const { error } = await migrator.migrateDown();
  if (error) {
    throw error;
  }
}
