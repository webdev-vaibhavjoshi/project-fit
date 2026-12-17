/**
 * @file CLI script running pending MySQL 8.4 Kysely migrations.
 */
import { createMysqlClient } from './client.js';
import { migrateToLatest } from './migrator.js';

const url =
  process.env['DATABASE_URL'] ??
  'mysql://nutritrack:nutritrack_dev_password@127.0.0.1:3306/nutritrack';

const client = createMysqlClient(url);
try {
  await migrateToLatest(client.db);
  console.warn('MySQL migrations applied successfully.');
} finally {
  await client.destroy();
}
