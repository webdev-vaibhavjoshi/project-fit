/**
 * @file Fastify application factory with Helmet, CORS allowlist, Zod type provider, and /health.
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

export interface ServerConfig {
  corsOrigin: string;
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

  return app;
}
