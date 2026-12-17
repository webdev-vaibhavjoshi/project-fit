# ADR-005: Offline-First Sync Architecture & Conflict Resolution

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

Users log meals, water, steps, and weight offline on mobile and may edit across devices. Sync must be idempotent, tolerant of retries/crashes, and strictly optional for "Continue without account" users.

## Decision

1. **Outbox + Monotonic Change Log:** Client writes SQLite domain rows + `outbox` entry in one transaction. `POST /v1/sync/push` accepts batches with `client_mutation_id` idempotency keys; `GET /v1/sync/pull?cursor=<seq>` reads server-assigned `change_log.seq` monotonically.
2. **Conflict Policy:** Row-level **Last-Write-Wins (LWW)** based on UTC `updated_at` (`DATETIME(3)`), with `deleted_at` soft-delete tombstones. Additive events (`meals`, `water_logs`) generate distinct UUIDv7 rows, minimizing conflicts; `step_logs` enforces `(user_id, local_date, source)` uniqueness.
3. **Sync Triggers:** App foreground (`@capacitor/app@9.0.2`), connectivity regained (`@capacitor/network@9.0.2`), 15-minute active interval, and Android background execution (`@capacitor/background-runner@4.1.0`). Exponential backoff + jitter, max batch 50 mutations.
4. **Local-Only Upgrade:** Anonymous users operate 100% locally; signing up or logging in later enqueues existing local records for initial push.

## Alternatives Considered

- **CRDTs / Operational Transform:** Unnecessary complexity for personal row-oriented nutrition logs.
- **Timestamp-only pull without `seq`:** Vulnerable to clock skew and missed concurrent writes.

## Consequences

- Server `seq` guarantees zero missed pulls; idempotent `client_mutation_id` prevents duplicate logs on flaky mobile networks.
