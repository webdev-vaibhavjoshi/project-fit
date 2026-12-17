# ADR-007: No Docker; Plain MySQL 8.4 via Environment Variables

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

Relying on virtualized database daemons or hardcoded service hostnames adds local operational overhead and duplicates configuration between `.env` files and orchestration manifests.

## Decision

1. Remove all local virtualization manifests (`docker-compose.yml`) and ephemeral test-runner packages.
2. Read API database settings exclusively from environment variables (`apps/api/.env` or process env): discrete `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, or a single `DATABASE_URL`.
3. Require a dedicated `TEST_DATABASE_URL` (for example `nutritrack_test`) for `*.int.test.ts` integration tests, automatically creating the test database if missing, running migrations before the suite, truncating tables between tests, and failing loudly if `TEST_DATABASE_URL` points at the main database.
4. Run GitHub Actions integration tests against a native `services: mysql` (`mysql:8.4`) block configured with `TEST_DATABASE_URL`.

## Alternatives Considered

- Maintaining a dual virtualized + native MySQL setup: rejected to keep a single unambiguous operational path across local workstations and CI.

## Consequences

- Consistent `.env`-driven database setup across development (`dev`), CLI tasks (`db:migrate`, `db:seed`, `db:reset`), and integration suites (`test:int`).
- Safe guardrails preventing accidental data loss in primary development or production databases during integration runs.
