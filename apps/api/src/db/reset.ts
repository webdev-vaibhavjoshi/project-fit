/**
 * @file CLI script tearing down and re-applying MySQL 8.4 schema migrations cleanly.
 */
import { createMysqlClient } from './client.js';
import { migrateDownAll, migrateToLatest } from './migrator.js';

const url =
  process.env['DATABASE_URL'] ??
  'mysql://nutritrack:nutritrack_dev_password@127.0.0.1:3306/nutritrack';

const client = createMysqlClient(url);
try {
  await migrateDownAll(client.db);
  await migrateToLatest(client.db);
  console.warn('MySQL database reset completed.');
} finally {
  await client.destroy();
}
