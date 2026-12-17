# ADR-004: Backend API Stack — Fastify 5, Kysely, Zod 4 & MySQL 8.4

- **Status:** Accepted (updated by ADR-007)
- **Date:** 2026-12-17

## Context

Sync, authentication, email OTP verification, and multi-device backups require a strongly typed, high-throughput Node.js API backed by MySQL 8.4 with strict schema validation and zero ORM magic.

## Decision

- **Runtime & Server:** `Node 22 LTS` + `fastify@5.12.10` with `fastify-type-provider-zod@7.0.0` and `zod@4.6.7`.
- **Query Builder & Migrations:** `kysely@0.29.10` + `mysql2@3.27.0` targeting **MySQL 8.4** (`utf8mb4`, `InnoDB`, `BINARY(16)` UUIDv7 PKs, `DATETIME(3)` UTC timestamps).
- **Configuration & Testing:** Plain MySQL 8.4 configured strictly via environment variables (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, or `DATABASE_URL`), with `vitest@5.1.2` integration suites targeting an isolated `TEST_DATABASE_URL` (see `docs/adr/007-plain-mysql-no-docker.md`).

## Alternatives Considered

- **Prisma / TypeORM:** Heavier runtime overhead, opaque generated SQL, and awkward `BINARY(16)` UUIDv7 + `change_log` cursor semantics.
- **Express:** Lacks built-in schema validation, encapsulation, and native Zod type provider performance.

## Consequences

- End-to-end type safety from Zod request/response schemas to parameterized Kysely SQL queries.
- Plain MySQL 8.4 connection settings come strictly from environment variables across development and CI (`ADR-007`).
