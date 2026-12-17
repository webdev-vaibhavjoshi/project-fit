/**
 * @file Kysely + mysql2 connection pool factory configured for UTC MySQL 8.4.
 */
import { Kysely, MysqlDialect } from 'kysely';
import { createPool, type Pool } from 'mysql2';
import type { Database } from './schema.js';

export interface MysqlClientHandle {
  db: Kysely<Database>;
  pool: Pool;
  destroy: () => Promise<void>;
}

/**
 * Create a Kysely MySQL 8.4 client from a standard `mysql://` URL.
 */
export function createMysqlClient(databaseUrl: string): MysqlClientHandle {
  const pool = createPool({
    uri: databaseUrl,
    connectionLimit: 10,
    timezone: 'Z',
    decimalNumbers: true,
    multipleStatements: false,
  });

  const db = new Kysely<Database>({
    dialect: new MysqlDialect({ pool }),
  });

  return {
    db,
    pool,
    destroy: async () => {
      await db.destroy();
    },
  };
}
