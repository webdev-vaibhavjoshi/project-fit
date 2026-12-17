/**
 * @file Testcontainers MySQL 8.4 integration test (skipped if Docker is unavailable).
 */
import { GenericContainer } from 'testcontainers';
import { describe, expect, it } from 'vitest';
import { createMysqlClient } from './client.js';
import { migrateToLatest } from './migrator.js';

describe('MySQL 8.4 integration (Testcontainers)', () => {
  it('applies full schema migrations against MySQL 8.4', async () => {
    const container = await new GenericContainer('mysql:8.4')
      .withEnvironment({
        MYSQL_ROOT_PASSWORD: 'root',
        MYSQL_DATABASE: 'nutritrack',
      })
      .withExposedPorts(3306)
      .start();

    try {
      const url = `mysql://root:root@${container.getHost()}:${container.getMappedPort(3306)}/nutritrack`;
      const client = createMysqlClient(url);
      await migrateToLatest(client.db);
      const users = await client.db.selectFrom('users').selectAll().execute();
      expect(users).toEqual([]);
      await client.destroy();
    } finally {
      await container.stop();
    }
  }, 120_000);
});
