/**
 * @file Plain MySQL 8.4 migration integration test using isolated TEST_DATABASE_URL.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { MysqlClientHandle } from './client.js';
import { cleanTestTables, initTestMysqlDatabase } from './config.js';

describe('MySQL 8.4 integration', () => {
  let client: MysqlClientHandle;

  beforeAll(async () => {
    client = await initTestMysqlDatabase();
  }, 60_000);

  beforeEach(async () => {
    await cleanTestTables(client.db);
  });

  afterAll(async () => {
    await client?.destroy();
  });

  it('creates isolated test database and applies full schema migrations cleanly', async () => {
    const users = await client.db.selectFrom('users').selectAll().execute();
    expect(users).toEqual([]);
  });
});
