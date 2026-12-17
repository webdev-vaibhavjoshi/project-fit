/**
 * @file MySQL 8.4 migration integration test (uses DATABASE_URL service container or Testcontainers fallback).
 */
import { GenericContainer } from 'testcontainers';
import { describe, expect, it } from 'vitest';
import { createMysqlClient } from './client.js';
import { migrateToLatest } from './migrator.js';

describe('MySQL 8.4 integration', () => {
  it('applies full schema migrations cleanly', async () => {
    const externalUrl = process.env.DATABASE_URL;
    const container = externalUrl
      ? null
      : await new GenericContainer('mysql:8.4')
          .withEnvironment({
            MYSQL_ROOT_PASSWORD: 'root',
            MYSQL_DATABASE: 'nutritrack',
          })
          .withExposedPorts(3306)
          .start();

    try {
      const url =
        externalUrl ??
        `mysql://root:root@${container!.getHost()}:${container!.getMappedPort(3306)}/nutritrack`;
      const client = createMysqlClient(url);
      await migrateToLatest(client.db);
      const users = await client.db.selectFrom('users').selectAll().execute();
      expect(Array.isArray(users)).toBe(true);
      await client.destroy();
    } finally {
      await container?.stop();
    }
  }, 120_000);
});
