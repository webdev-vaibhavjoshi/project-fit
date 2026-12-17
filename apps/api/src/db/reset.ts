/**
 * @file CLI script tearing down and re-applying MySQL 8.4 schema migrations cleanly.
 */
import { createMysqlClient } from './client.js';
import { requireDatabaseUrl } from './config.js';
import { migrateDownAll, migrateToLatest } from './migrator.js';

const url = requireDatabaseUrl();

const client = createMysqlClient(url);
try {
  await migrateDownAll(client.db);
  await migrateToLatest(client.db);
  console.warn('MySQL database reset completed.');
} finally {
  await client.destroy();
}
