# Offline-First Sync Specification

## 1. Core Guarantees

- **SQLite is the UI source of truth.** Every screen reads/writes SQLite only.
- **Transactional Outbox:** Every local mutation inserts/updates the domain table AND inserts an `outbox` row inside the same SQLite transaction.
- **Idempotency:** Each outbox item carries a UUIDv7 `client_mutation_id`. The server deduplicates repeats safely.
- **Monotonic Pull Cursor:** Server appends every accepted mutation to `change_log` (`seq BIGINT AUTO_INCREMENT`). Clients pass `?cursor=<last_seq>` to `GET /v1/sync/pull`.

## 2. Conflict Resolution

- **Rule:** Per-row **Last-Write-Wins (LWW)** comparing UTC `updated_at` (`DATETIME(3)`).
- **Deletes:** Soft-delete tombstones (`deleted_at` timestamp). Deleting a newer edit wins only if `deleted_at >= server.updated_at`.
- **Additive Logs:** `meals`, `meal_items`, `water_logs`, and `weight_logs` create new UUIDv7 rows, making write-write collisions rare.
- **Step Logs:** Enforces unique `(user_id, local_date, source)` so re-logging today's manual steps updates cleanly via LWW.

## 3. Sync Triggers, Batching & Backoff

- **Triggers:**
  1. App comes to foreground (`@capacitor/app`).
  2. Network connectivity regained (`@capacitor/network`).
  3. Every 15 minutes while app is open.
  4. Background runner / Android WorkManager periodic sync (`@capacitor/background-runner`).
- **Batching:** Up to `50` outbox items per `POST /v1/sync/push` request; loop until outbox is drained, then pull pages of `200` until `hasMore = false`.
- **Backoff:** Exponential `base = 2s * 2^attempts` capped at `15 min` + `±20%` jitter. Crash-safe because `outbox` rows persist until ACKed.

## 4. Anonymous ("Continue Without Account") Upgrade

- Local rows use a placeholder local `user_id` (`00000000-0000-7000-8000-000000000000`).
- When the user signs up or logs in later, a local migration re-assigns `user_id` to the authenticated user's ID and enqueues all non-deleted rows into `outbox` for initial upload.

## 5. System Status States

- `idle` (synced) -> `syncing` -> `offline` (Screen `8.1`) -> `error` / `session_expired` (Screen `8.5` when refresh token fails).
