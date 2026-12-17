# Security & Privacy Baseline (OWASP MASVS L1 + ASVS L2)

## 1. Mobile Security (Android & PWA)

- **Encrypted Local Storage:** SQLite encrypted with **SQLCipher** (`@capacitor-community/sqlite`). Random 256-bit passphrase generated on first run and stored in **Android Keystore** (`@aparajita/capacitor-secure-storage`).
- **Secrets Isolation:** JWT access/refresh tokens and the user's **Gemini API key** live ONLY in Keystore/secure storage — never in SQLite, MySQL, `localStorage`, or git.
- **Android Manifest Hardening:** `android:allowBackup="false"`, `android:usesCleartextTraffic="false"`, `android:screenOrientation="portrait"`, TLS 1.2+ only.
- **App Lock & Privacy Screen:** Optional biometric/device-PIN lock (`@capgo/capacitor-native-biometric`) + `FLAG_SECURE` hide-in-recents toggle when enabled (`7.10_privacy_security_light`).

## 2. Backend Security (Fastify + MySQL)

- **Authentication:** `argon2id` password hashing; 15-minute access JWT (`jose` HS256/EdDSA); 30-day rotating opaque refresh tokens stored as `SHA-256` hashes with `family_id` reuse detection (replay revokes entire token family).
- **Email OTP:** 6-digit CSPRNG OTP stored hashed (`SHA-256`), 10-minute expiry, max 5 attempts before lock/invalidation.
- **Transport & Headers:** `@fastify/helmet`, strict `@fastify/cors` allowlist, `@fastify/rate-limit` per IP (100 req/min general; 5 req/min auth/OTP) and per account key.
- **Input, Config & SQL Safety:** Strict Zod validation on every request body/query/param; 100% parameterized Kysely SQL queries; plain MySQL 8.4 connection settings sourced exclusively from environment variables or gitignored `apps/api/.env` (`ADR-007`), with isolated `TEST_DATABASE_URL` guards preventing accidental test writes to primary DBs.
- **Logging & Audit:** Redact `authorization`, `password`, `otp`, `refreshToken`, `apiKey` in Fastify logger. Write auth events (`signup`, `login`, `login_failed`, `refresh_reuse`, `password_reset`, `account_deleted`) to `audit_log`.

## 3. Privacy, Gemini Disclosure & DPDP Erasure

- **Gemini AI Disclosure:** Before enabling Smart Log (`3.10`, `7.7`), inform the user that meal descriptions and resized food photos are sent directly from their device to Google's Gemini API under their own Google AI Studio key/tier.
- **Consent & Erasure:**
  - `GET /v1/account/export` exports all user data in JSON.
  - `DELETE /v1/account` deletes the user row (cascading all domain rows, foods owned by user, refresh tokens, devices) and clears local SQLite + Keystore on confirmation (`7.14`).
- **CI Auditing:** `pnpm audit --audit-level=moderate` runs in GitHub Actions.
