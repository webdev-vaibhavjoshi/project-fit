/**
 * @file Process entrypoint wiring MySQL 8.4 Kysely repositories into the Fastify server.
 */
import { resolveDatabaseUrl } from './db/config.js';
import { createMysqlClient } from './db/client.js';
import { MysqlAccountRepository } from './repositories/mysql-account-repository.js';
import { MysqlAuthRepository } from './repositories/mysql-auth-repository.js';
import { MysqlSyncRepository } from './repositories/mysql-sync-repository.js';
import { buildServer } from './server.js';
import { createOtpDispatcher } from './services/mailer.js';

const databaseUrl = resolveDatabaseUrl();
const port = Number(process.env['PORT'] ?? 4000);
const host = process.env['HOST'] ?? '127.0.0.1';
const corsOrigin =
  process.env['CORS_ORIGIN'] ??
  'https://localhost,http://localhost,capacitor://localhost,http://localhost:5173';
const jwtSecret = process.env['JWT_SECRET'];
const otpPepper = process.env['OTP_PEPPER'];

const mysql = databaseUrl ? createMysqlClient(databaseUrl) : null;

const app = await buildServer({
  corsOrigin,
  jwtSecret,
  otpPepper,
  onDispatchOtp: createOtpDispatcher(),
  repositories: mysql
    ? {
        auth: new MysqlAuthRepository(mysql.db),
        sync: new MysqlSyncRepository(mysql.db),
        account: new MysqlAccountRepository(mysql.db),
      }
    : undefined,
});

await app.listen({ port, host });
