/**
 * @file Process entrypoint for @nutritrack/api.
 */
import { buildServer } from './server.js';

const port = Number(process.env['PORT'] ?? 4000);
const host = process.env['HOST'] ?? '0.0.0.0';
const corsOrigin = process.env['CORS_ORIGIN'] ?? 'http://localhost:5173,capacitor://localhost';

const app = await buildServer({ corsOrigin });
await app.listen({ port, host });
