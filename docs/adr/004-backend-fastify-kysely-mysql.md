# ADR-004: Backend API Stack — Fastify 5, Kysely, Zod 4 & MySQL 8.4

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

Sync, authentication, email OTP verification, and multi-device backups require a strongly typed, high-throughput Node.js API backed by MySQL 8.4 with strict schema validation and zero ORM magic.

## Decision

- **Runtime & Server:** `Node 22 LTS` + `fastify@5.12.10` with `fastify-type-provider-zod@7.0.0` and `zod@4.6.7`.
- **Query Builder & Migrations:** `kysely@0.29.10` + `mysql2@3.27.0` targeting **MySQL 8.4** (`utf8mb4`, `InnoDB`, `BINARY(16)` UUIDv7 PKs, `DATETIME(3)` UTC timestamps).
- **Testing:** `vitest@5.1.2` + `testcontainers@12.2.3` (`@testcontainers/mysql`) in CI and Docker environments. Local `docker-compose.yml` provides `mysql:8.4`.

## Alternatives Considered

- **Prisma / TypeORM:** Heavier runtime overhead, opaque generated SQL, and awkward `BINARY(16)` UUIDv7 + `change_log` cursor semantics.
- **Express:** Lacks built-in schema validation, encapsulation, and native Zod type provider performance.

## Consequences

- End-to-end type safety from Zod request/response schemas to parameterized Kysely SQL queries.
- Integration tests require Docker (`testcontainers`) or a configured MySQL 8.4 test DSN (`TEST_MYSQL_URL`) when Docker is unavailable locally.
