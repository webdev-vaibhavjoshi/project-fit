# System Architecture

## 1. High-Level Topology

NutriTrack AI is an **offline-first mobile application** (`apps/mobile`, React + Capacitor Android/PWA) backed by a **Fastify + MySQL 8.4 sync & auth service** (`apps/api`) and a shared contract package (`packages/shared`).

```mermaid
flowchart LR
  UI["Mobile Screens (UI Kit)"] --> Hooks["Feature Hooks (TanStack Query / Zustand)"]
  Hooks --> Services["Domain Services (Nutrition, Smart Food, Sync)"]
  Services --> Repos["Repositories (Parameterized SQL)"]
  Repos --> SQLite[("SQLite + SQLCipher\n(WASM on Web)")]
  Services --> Keystore["Android Keystore\n(Passphrase, JWT, Gemini Key)"]
  Services --> Gemini["Gemini API\n(User Key, Unknown Foods/Photos)"]
  Sync["Sync Worker (Outbox/Pull)"] <--> API["Fastify 5 REST API"]
  API --> MySQL[("MySQL 8.4\n(InnoDB utf8mb4)")]
```

## 2. Mobile Layer Boundaries (`apps/mobile/src/`)

- `app/` — Router (`react-router-dom`), QueryClient, ThemeProvider, Auth/Lock gate, Sync orchestrator.
- `features/<name>/` — Domain slices: `auth`, `onboarding`, `today`, `meals`, `body`, `insights`, `foods`, `settings`, `system`.
  - Inside each feature: `screens -> hooks -> services -> repositories -> db`.
  - Only `hooks/` and `screens/` are exported through `features/<name>/index.ts`.
- `components/ui/` & `components/layout/` — Pure Cobalt Glass primitives; zero data-fetching or repository imports.
- `db/` — SQLite connection, SQLCipher key bootstrap, versioned migrations (`PRAGMA user_version`), and one-time IndexedDB (`nutritrack_ai_db`) migrator.
- `sync/` — Outbox dispatcher, pull cursor processor, network/lifecycle listeners, Capacitor background runner.

## 3. Backend Layer Boundaries (`apps/api/src/`)

- `plugins/` — Helmet, CORS allowlist, Rate-limit, Zod type provider, Auth JWT verifier, Error mapper.
- `modules/<domain>/` — `routes.ts -> service.ts -> repository.ts`.
- `db/` — Kysely MySQL 8.4 pool configured via environment variables (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` or `DATABASE_URL`; isolated `TEST_DATABASE_URL` for integration suites), versioned migrations, and `change_log` writer inside transactions.

## 4. Shared Package (`packages/shared/src/`)

- `schemas/` — Zod schemas & TypeScript DTOs for auth, profile, goals, foods, meals, body logs, sync push/pull, backup/export.
- `nutrition/` — Mifflin-St Jeor target calculator, macro validation (`4P + 4C + 9F`), fuzzy matcher utilities.
- `errors/` — `AppError` class and canonical `ErrorCode` enum.
- `ids/` — UUIDv7 generator and `BINARY(16)` <-> string helpers.
