/**
 * @file Fastify application factory with Helmet, CORS allowlist, Zod type provider, /health, and /v1/*.
 */
import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { AppError, ErrorCode } from '@nutritrack/shared';
import type {
  AccountRepository,
  AuthRepository,
  SyncRepository,
} from './repositories/contracts.js';
import { registerV1Routes } from './routes/v1-routes.js';
import { AccountService } from './services/account-service.js';
import { AuthService, type AuthServiceConfig } from './services/auth-service.js';
import { SyncService } from './services/sync-service.js';

export interface ServerConfig {
  corsOrigin: string;
  jwtSecret?: string;
  otpPepper?: string;
  onDispatchOtp?: AuthServiceConfig['onDispatchOtp'];
  repositories?: {
    auth: AuthRepository;
    sync: SyncRepository;
    account: AccountRepository;
  };
}

/**
 * Build and configure the Fastify server instance without binding a port.
 */
export async function buildServer(config: ServerConfig): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      redact: ['req.headers.authorization', 'body.password', 'body.refreshToken', 'body.code'],
    },
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(helmet);
  await app.register(cors, {
    origin: config.corsOrigin === '*' ? false : config.corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  });
  await app.register(rateLimit, { max: 100, timeWindow: '1 minute' });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.httpStatus).send({
        error: {
          code: err.code,
          message: err.message,
          details: err.details,
          requestId: req.id,
        },
      });
    }
    const status =
      typeof (err as { statusCode?: number }).statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 500;
    const code = status === 400 ? ErrorCode.VALIDATION_ERROR : ErrorCode.INTERNAL_ERROR;
    return reply.status(status).send({
      error: {
        code,
        message: status >= 500 ? 'Internal server error' : (err as Error).message,
        requestId: req.id,
      },
    });
  });

  app.get('/health', async () => ({ status: 'ok', service: 'nutritrack-api' }));

  if (config.repositories) {
    const jwtSecret = config.jwtSecret ?? 'dev-only-secret-change-in-production-32chars';
    const otpPepper = config.otpPepper ?? 'dev-only-pepper';
    registerV1Routes(app, {
      jwtSecret,
      otpPepper,
      auth: new AuthService(config.repositories.auth, {
        jwtSecret,
        otpPepper,
        onDispatchOtp: config.onDispatchOtp,
      }),
      sync: new SyncService(config.repositories.sync),
      account: new AccountService(config.repositories.account),
    });
  }

  return app;
}
