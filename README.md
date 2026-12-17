# project-fit (NutriTrack AI)

Offline-first Android & PWA nutrition, hydration, steps, and body-weight tracker built with React 18, TypeScript, Tailwind CSS (Cobalt Glass), Capacitor 8, SQLite/SQLCipher, Fastify 5, and plain MySQL 8.4 configured strictly via environment variables.

## Workspaces

- `apps/mobile` — Offline-first React + Capacitor Android/PWA client (`jeep-sqlite` WASM on Web, SQLCipher + Android Keystore on native).
- `apps/api` — Fastify 5 + Kysely + Zod sync & auth backend connected to plain MySQL 8.4 via `DATABASE_URL` or `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` (and `TEST_DATABASE_URL` for `*.int.test.ts`).
- `packages/shared` — Shared Zod schemas, DTO types, UUIDv7 helpers, error codes, and Mifflin-St Jeor nutrition calculator.

See [GUIDE.md](GUIDE.md) for local MySQL setup, build, test, and Android release commands.
