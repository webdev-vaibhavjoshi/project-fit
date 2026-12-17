/**
 * @file Smoke tests for Fastify server health & structured error handling.
 */
import { describe, expect, it } from 'vitest';
import { buildServer } from './server.js';

describe('API server foundation', () => {
  it('returns healthy status from GET /health', async () => {
    const app = await buildServer({ corsOrigin: 'http://localhost:5173' });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok', service: 'nutritrack-api' });
    await app.close();
  });
});
