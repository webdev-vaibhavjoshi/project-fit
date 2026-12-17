/**
 * @file Process entrypoint wiring MySQL 8.4 Kysely repositories into the Fastify server.
 */
import { createMysqlClient } from './db/client.js';
import { MysqlAccountRepository } from './repositories/mysql-account-repository.js';
import { MysqlAuthRepository } from './repositories/mysql-auth-repository.js';
import { MysqlSyncRepository } from './repositories/mysql-sync-repository.js';
import { buildServer } from './server.js';

const port = Number(process.env['PORT'] ?? 4000);
const host = process.env['HOST'] ?? '0.0.0.0';
const corsOrigin = process.env['CORS_ORIGIN'] ?? 'http://localhost:5173,capacitor://localhost';
const databaseUrl = process.env['DATABASE_URL'];
const jwtSecret = process.env['JWT_SECRET'];
const otpPepper = process.env['OTP_PEPPER'];

const mysql = databaseUrl ? createMysqlClient(databaseUrl) : null;

const app = await buildServer({
  corsOrigin,
  jwtSecret,
  otpPepper,
  repositories: mysql
    ? {
        auth: new MysqlAuthRepository(mysql.db),
        sync: new MysqlSyncRepository(mysql.db),
        account: new MysqlAccountRepository(mysql.db),
      }
    : undefined,
});

await app.listen({ port, host });
