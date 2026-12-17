/**
 * @file Environment-only MySQL configuration loader and safe isolated test database helpers.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql, type Kysely } from 'kysely';
import mysql from 'mysql2/promise';
import { createMysqlClient, type MysqlClientHandle } from './client.js';
import { migrateToLatest } from './migrator.js';
import type { Database } from './schema.js';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const API_ENV_PATH = path.resolve(MODULE_DIR, '../../.env');
const ROOT_ENV_PATH = path.resolve(MODULE_DIR, '../../../../.env');

let envLoaded = false;

/**
 * Load `apps/api/.env` and repo-root `.env` once if present (existing `process.env` keys take precedence).
 */
export function loadApiEnv(): void {
  if (envLoaded) return;
  envLoaded = true;
  if (fs.existsSync(API_ENV_PATH)) {
    process.loadEnvFile(API_ENV_PATH);
  }
  if (fs.existsSync(ROOT_ENV_PATH)) {
    process.loadEnvFile(ROOT_ENV_PATH);
  }
}

function buildMysqlUrl(parts: {
  host?: string;
  port?: string;
  user?: string;
  password?: string;
  dbName?: string;
  socketPath?: string;
}): string | null {
  const host = parts.host?.trim();
  const port = parts.port?.trim() || '3306';
  const user = parts.user?.trim();
  const password = parts.password ?? '';
  const dbName = parts.dbName?.trim();
  const socketPath = parts.socketPath?.trim();

  if (!user || !dbName || (!host && !socketPath)) {
    return null;
  }

  const auth = password
    ? `${encodeURIComponent(user)}:${encodeURIComponent(password)}`
    : encodeURIComponent(user);
  const url = new URL(
    `mysql://${auth}@${host || 'localhost'}:${port}/${encodeURIComponent(dbName)}`,
  );
  if (socketPath) {
    url.searchParams.set('socketPath', socketPath);
  }
  return url.toString();
}

/**
 * Build a `mysql://` DSN strictly from `DATABASE_URL` or `DB_HOST`/`DB_PORT`/`DB_USER`/`DB_PASSWORD`/`DB_NAME`.
 */
export function resolveDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string | null {
  loadApiEnv();

  const direct = env['DATABASE_URL']?.trim();
  if (direct) return direct;

  return buildMysqlUrl({
    host: env['DB_HOST'],
    port: env['DB_PORT'],
    user: env['DB_USER'],
    password: env['DB_PASSWORD'],
    dbName: env['DB_NAME'],
    socketPath: env['DB_SOCKET'],
  });
}

/**
 * Require a configured main database DSN from environment variables for CLI DB tasks.
 */
export function requireDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const url = resolveDatabaseUrl(env);
  if (!url) {
    throw new Error(
      'MySQL configuration missing. Set DATABASE_URL or DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME in environment or apps/api/.env.',
    );
  }
  return url;
}

/**
 * Validate `TEST_DATABASE_URL` (or `TEST_DB_NAME` + `DB_*`), failing loudly if unset or pointing at the main database.
 */
export function resolveSafeTestDatabaseUrl(env: NodeJS.ProcessEnv = process.env): {
  testUrl: string;
  adminUrl: string;
  dbName: string;
} {
  loadApiEnv();

  const testUrl =
    env['TEST_DATABASE_URL']?.trim() ||
    buildMysqlUrl({
      host: env['TEST_DB_HOST'] ?? env['DB_HOST'],
      port: env['TEST_DB_PORT'] ?? env['DB_PORT'],
      user: env['TEST_DB_USER'] ?? env['DB_USER'],
      password: env['TEST_DB_PASSWORD'] ?? env['DB_PASSWORD'],
      dbName: env['TEST_DB_NAME'],
      socketPath: env['TEST_DB_SOCKET'] ?? env['DB_SOCKET'],
    });

  if (!testUrl) {
    throw new Error(
      'TEST_DATABASE_URL or TEST_DB_NAME must be set to run MySQL integration tests (for example: TEST_DB_NAME=nutritrack_test).',
    );
  }

  const parsedTest = new URL(testUrl);
  const dbName = parsedTest.pathname.replace(/^\//, '');
  if (!dbName || !/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(
      `Invalid test database name "${dbName}" in TEST_DATABASE_URL; expected alphanumeric/underscore identifier.`,
    );
  }

  const mainDbEnvName = env['DB_NAME']?.trim();
  const mainUrl = resolveDatabaseUrl(env);
  if (mainUrl) {
    const parsedMain = new URL(mainUrl);
    const mainDbName = parsedMain.pathname.replace(/^\//, '');
    const sameServer =
      parsedMain.hostname === parsedTest.hostname &&
      (parsedMain.port || '3306') === (parsedTest.port || '3306');
    if (testUrl === mainUrl || (sameServer && mainDbName && mainDbName === dbName)) {
      throw new Error(
        `Refusing to run integration tests against the main database "${dbName}". Configure TEST_DATABASE_URL to point to a separate database.`,
      );
    }
  }

  if (mainDbEnvName && dbName === mainDbEnvName && !mainUrl) {
    throw new Error(
      `Refusing to run integration tests against DB_NAME="${mainDbEnvName}". Use a separate database in TEST_DATABASE_URL.`,
    );
  }

  if (dbName === 'nutritrack') {
    throw new Error(
      'Refusing to run integration tests against default production database name "nutritrack". Use a dedicated test database such as "nutritrack_test".',
    );
  }

  const adminParsed = new URL(testUrl);
  adminParsed.pathname = '/';
  return {
    testUrl,
    adminUrl: adminParsed.toString(),
    dbName,
  };
}

const DOMAIN_TABLES_IN_CLEAR_ORDER = [
  'feedback',
  'change_log',
  'audit_log',
  'one_time_codes',
  'refresh_tokens',
  'devices',
  'meal_items',
  'meals',
  'food_aliases',
  'foods',
  'reminders',
  'step_logs',
  'weight_logs',
  'water_logs',
  'user_milestones',
  'user_goals',
  'user_settings',
  'user_profiles',
  'users',
] as const;

/**
 * Truncate all application tables safely between integration tests (preserving migration metadata).
 */
export async function cleanTestTables(db: Kysely<Database>): Promise<void> {
  await db.connection().execute(async (conn) => {
    await sql.raw('SET FOREIGN_KEY_CHECKS = 0').execute(conn);
    try {
      for (const table of DOMAIN_TABLES_IN_CLEAR_ORDER) {
        await sql.raw(`DELETE FROM \`${table}\``).execute(conn);
      }
    } finally {
      await sql.raw('SET FOREIGN_KEY_CHECKS = 1').execute(conn);
    }
  });
}

/**
 * Create the isolated test database if missing, apply all migrations, and return an active Kysely handle.
 */
export async function initTestMysqlDatabase(
  env: NodeJS.ProcessEnv = process.env,
): Promise<MysqlClientHandle> {
  const { testUrl, adminUrl, dbName } = resolveSafeTestDatabaseUrl(env);
  const adminConn = await mysql.createConnection(adminUrl);
  try {
    await adminConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await adminConn.end();
  }

  const client = createMysqlClient(testUrl);
  await migrateToLatest(client.db);
  return client;
}
