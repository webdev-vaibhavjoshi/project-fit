# ADR-001: Monorepo with pnpm Workspaces and Tooling

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

NutriTrack AI requires shared domain contracts (Zod schemas, DTOs, nutrition math, constants) consumed identically by both the offline-first Capacitor mobile client and the Fastify backend API, enforced by strict boundary checks and fast CI runs.

## Decision

Use **pnpm workspaces** (`pnpm@12.29.0`, `Node@22.23.5` LTS) with three workspace packages:

- `apps/mobile` — React `18.3.1`, TypeScript `5.8.3`, Vite `6.3.x`, Capacitor `9.2.0`
- `apps/api` — Fastify `5.12.10`, Kysely `0.29.10`, MySQL `8.4` (`mysql2@3.27.0`)
- `packages/shared` — `zod@4.6.7`, UUIDv7 helpers, Mifflin-St Jeor math, error codes, DTO types

Enforce code boundaries and formatting via `eslint@10.17.0`, `typescript-eslint@8.76.0`, `eslint-plugin-boundaries@5.x`, `prettier@3.10.3`, `husky`, `lint-staged`, and a root `pnpm check` pipeline (typecheck + lint + check:design + test).

## Alternatives Considered

- **npm/yarn workspaces:** Slower linking and weaker strict dependency isolation than pnpm.
- **Single flat package:** Causes accidental UI-to-DB or server-to-browser coupling without clear workspace boundaries.

## Consequences

- Shared Zod schemas and nutrition math are compiled once and verified identically in browser and API tests.
- Contributors must use `pnpm` (activated via `corepack`).
