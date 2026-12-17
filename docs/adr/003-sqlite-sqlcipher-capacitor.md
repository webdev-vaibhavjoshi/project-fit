# ADR-003: Encrypted Local SQLite, IndexedDB One-Time Migration & Capacitor 8

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

The mobile app must run 100% offline-first on Android and Web/PWA, encrypt local health data at rest, protect the user's Gemini API key and auth refresh tokens in hardware-backed storage, migrate existing data from the legacy `nutritrack_ai_db` IndexedDB database without data loss, and run on the target Node 22 LTS toolchain.

## Decision

1. **Capacitor `8.7.1`** (`@capacitor/core@8.7.1`, `@capacitor/android@8.7.1`, `@capacitor/cli@8.7.1`) targeting **Android `minSdkVersion 24` / `compileSdkVersion 35` / `targetSdkVersion 35`** with Node 22 LTS compatibility (verified `@capacitor/cli@9.2.0` hard-requires Node >= 24).
2. **Encrypted Local SQLite:** `@capacitor-community/sqlite@8.1.1` using SQLCipher encryption on Android and `jeep-sqlite` WASM mode on Web/PWA.
3. **Hardware-Backed Keystore:** `@aparajita/capacitor-secure-storage@7.1.6` stores the SQLCipher DB passphrase, JWT refresh/access session tokens, and user Gemini API key (with Web Crypto fallback warning on desktop web).
4. **IndexedDB Migration:** On first SQLite launch, a transactional one-time migrator reads `nutritrack_ai_db` (`meals`, `checkins`, `meta` stores), inserts them into SQLite + outbox with deterministic UUIDv7 IDs, moves any stored Gemini key to Keystore, and sets `migrated_from_idb_v1 = true` in SQLite metadata.

## Alternatives Considered

- **IndexedDB only:** No SQLCipher encryption, weaker relational constraints/indexes, and no SQLite-level transactions across outbox + domain rows.
- **Capacitor 7 with older plugins:** `@capacitor-community/sqlite@9.0.0` and `@aparajita/capacitor-secure-storage@8.0.1` target Capacitor 9+, matching current Android SDK 35 support.

## Consequences

- Every DB write updates domain tables and enqueues an `outbox` row atomically in one SQLite transaction.
- Existing users upgrading from the earlier app keep all meals, weight, steps, water, and target settings.
