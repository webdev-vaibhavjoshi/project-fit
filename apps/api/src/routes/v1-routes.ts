/**
 * @file Versioned `/v1/*` Fastify HTTP routes with Zod validation, JWT guard, and strict rate limits.
 */
import {
  AppError,
  ErrorCode,
  feedbackSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  resetPasswordSchema,
  signUpSchema,
  syncPushRequestSchema,
  verifyEmailSchema,
} from '@nutritrack/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { sha256Hex, verifyAccessJwt } from '../services/crypto.js';
import type { AccountService } from '../services/account-service.js';
import type { AuthService } from '../services/auth-service.js';
import type { SyncService } from '../services/sync-service.js';

export interface RouteServices {
  auth: AuthService;
  sync: SyncService;
  account: AccountService;
  jwtSecret: string;
  otpPepper: string;
}

function extractMeta(
  req: FastifyRequest,
  pepper: string,
): {
  ipHash: string | null;
  userAgent: string | null;
} {
  return {
    ipHash: req.ip ? sha256Hex(req.ip, pepper) : null,
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
  };
}

async function requireUser(
  req: FastifyRequest,
  jwtSecret: string,
): Promise<{
  userId: string;
  deviceId: string;
}> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError({
      code: ErrorCode.UNAUTHORIZED,
      message: 'Authentication required.',
      httpStatus: 401,
    });
  }
  const claims = await verifyAccessJwt(header.slice('Bearer '.length).trim(), jwtSecret);
  return { userId: claims.sub, deviceId: claims.deviceId };
}

/**
 * Register all `/v1/*` endpoints cleanly on the Fastify instance.
 */
export function registerV1Routes(app: FastifyInstance, services: RouteServices): void {
  const typed = app.withTypeProvider<ZodTypeProvider>();

  typed.post(
    '/v1/auth/signup',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: { body: signUpSchema },
    },
    async (req, reply) => {
      const result = await services.auth.signUp(req.body, extractMeta(req, services.otpPepper));
      return reply.status(201).send(result);
    },
  );

  typed.post(
    '/v1/auth/verify-email',
    {
      config: { rateLimit: { max: 15, timeWindow: '1 minute' } },
      schema: { body: verifyEmailSchema },
    },
    async (req) => {
      return services.auth.verifyEmail(req.body, extractMeta(req, services.otpPepper));
    },
  );

  typed.post(
    '/v1/auth/login',
    {
      config: { rateLimit: { max: 15, timeWindow: '1 minute' } },
      schema: { body: loginSchema },
    },
    async (req) => {
      return services.auth.login(req.body, extractMeta(req, services.otpPepper));
    },
  );

  typed.post(
    '/v1/auth/refresh',
    {
      config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
      schema: { body: refreshSchema },
    },
    async (req) => {
      return services.auth.refresh(req.body, extractMeta(req, services.otpPepper));
    },
  );

  typed.post(
    '/v1/auth/logout',
    {
      schema: { body: z.object({ refreshToken: z.string().min(10) }) },
    },
    async (req, reply) => {
      const authUser = await requireUser(req, services.jwtSecret);
      await services.auth.logout(req.body.refreshToken, authUser.userId);
      return reply.status(204).send();
    },
  );

  typed.post(
    '/v1/auth/forgot-password',
    {
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
      schema: { body: forgotPasswordSchema },
    },
    async (req, reply) => {
      await services.auth.forgotPassword(req.body.email);
      return reply.status(202).send({ status: 'ok' });
    },
  );

  typed.post(
    '/v1/auth/reset-password',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: { body: resetPasswordSchema },
    },
    async (req, reply) => {
      await services.auth.resetPassword(req.body, extractMeta(req, services.otpPepper));
      return reply.status(204).send();
    },
  );

  typed.post(
    '/v1/sync/push',
    {
      schema: { body: syncPushRequestSchema },
    },
    async (req) => {
      const authUser = await requireUser(req, services.jwtSecret);
      return services.sync.pushBatch(authUser.userId, req.body.mutations);
    },
  );

  typed.get(
    '/v1/sync/pull',
    {
      schema: {
        querystring: z.object({
          cursor: z.coerce.number().int().min(0).default(0),
          limit: z.coerce.number().int().min(1).max(500).default(200),
        }),
      },
    },
    async (req) => {
      const authUser = await requireUser(req, services.jwtSecret);
      return services.sync.pullSince(authUser.userId, req.query.cursor, req.query.limit);
    },
  );

  typed.get('/v1/account/export', async (req) => {
    const authUser = await requireUser(req, services.jwtSecret);
    return services.account.exportData(authUser.userId);
  });

  typed.delete('/v1/account', async (req, reply) => {
    const authUser = await requireUser(req, services.jwtSecret);
    await services.account.deleteAccount(authUser.userId);
    return reply.status(204).send();
  });

  typed.post(
    '/v1/feedback',
    {
      schema: { body: feedbackSchema },
    },
    async (req, reply) => {
      const authUser = await requireUser(req, services.jwtSecret);
      const saved = await services.account.submitFeedback({
        userId: authUser.userId,
        category: req.body.category,
        message: req.body.message,
        appVersion: req.body.appVersion,
      });
      return reply.status(201).send(saved);
    },
  );
}
