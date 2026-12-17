/**
 * @file Unit tests verifying environment-only MySQL DSN resolution and test-database isolation guards.
 */
import { describe, expect, it } from 'vitest';
import { resolveDatabaseUrl, resolveSafeTestDatabaseUrl } from './config.js';

describe('API MySQL environment config', () => {
  it('resolves discrete DB_* variables or single DATABASE_URL', () => {
    expect(
      resolveDatabaseUrl({
        DB_HOST: '127.0.0.1',
        DB_PORT: '3306',
        DB_USER: 'nutritrack',
        DB_PASSWORD: 'pw@word',
        DB_NAME: 'nutritrack',
      }),
    ).toBe('mysql://nutritrack:pw%40word@127.0.0.1:3306/nutritrack');

    expect(
      resolveDatabaseUrl({
        DATABASE_URL: 'mysql://u:p@127.0.0.1:3306/custom_db',
        DB_HOST: 'ignored',
      }),
    ).toBe('mysql://u:p@127.0.0.1:3306/custom_db');
  });

  it('fails loudly if TEST_DATABASE_URL is missing or points at main database', () => {
    expect(() => resolveSafeTestDatabaseUrl({})).toThrow(
      /TEST_DATABASE_URL or TEST_DB_NAME must be set/,
    );

    expect(() =>
      resolveSafeTestDatabaseUrl({
        DATABASE_URL: 'mysql://nutritrack:pass@127.0.0.1:3306/nutritrack_main',
        TEST_DATABASE_URL: 'mysql://nutritrack:pass@127.0.0.1:3306/nutritrack_main',
      }),
    ).toThrow(/Refusing to run integration tests against the main database/);

    expect(() =>
      resolveSafeTestDatabaseUrl({
        DB_HOST: '127.0.0.1',
        DB_USER: 'nutritrack',
        DB_NAME: 'app_prod',
        TEST_DATABASE_URL: 'mysql://nutritrack:pass@127.0.0.1:3306/app_prod',
      }),
    ).toThrow(/Refusing to run integration tests against/);

    expect(() =>
      resolveSafeTestDatabaseUrl({
        TEST_DATABASE_URL: 'mysql://nutritrack:pass@127.0.0.1:3306/nutritrack',
      }),
    ).toThrow(/Refusing to run integration tests against default production database/);

    expect(
      resolveSafeTestDatabaseUrl({
        DB_HOST: '127.0.0.1',
        DB_PORT: '3306',
        DB_USER: 'nutritrack',
        DB_PASSWORD: 'pass',
        DB_NAME: 'nutritrack',
        TEST_DB_NAME: 'nutritrack_test',
      }),
    ).toMatchObject({ dbName: 'nutritrack_test' });

    expect(
      resolveSafeTestDatabaseUrl({
        DATABASE_URL: 'mysql://nutritrack:pass@127.0.0.1:3306/nutritrack',
        TEST_DATABASE_URL: 'mysql://nutritrack:pass@127.0.0.1:3306/nutritrack_test',
      }),
    ).toMatchObject({ dbName: 'nutritrack_test' });
  });
});
