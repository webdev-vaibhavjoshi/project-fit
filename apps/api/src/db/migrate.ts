/**
 * @file CLI script running pending MySQL 8.4 Kysely migrations.
 */
import { createMysqlClient } from './client.js';
import { requireDatabaseUrl } from './config.js';
import { migrateToLatest } from './migrator.js';

const url = requireDatabaseUrl();

const client = createMysqlClient(url);
try {
  await migrateToLatest(client.db);
  console.warn('MySQL migrations applied successfully.');
} finally {
  await client.destroy();
}
