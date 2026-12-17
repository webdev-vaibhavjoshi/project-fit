# ADR-006: Security Architecture (OWASP MASVS L1 & ASVS L2)

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

Health, body measurements, authentication credentials, and user Gemini API keys are sensitive personal data subject to OWASP MASVS L1 (mobile), OWASP ASVS L2 (API), and DPDP-style consent/erasure principles.

## Decision

- **Password Hashing:** `argon2@0.45.3` (`Argon2id`, memory-hard parameters).
- **Sessions:** Short-lived JWT access tokens (`jose@6.3.1`, 15 min) + opaque rotating refresh tokens stored hashed (`SHA-256`) in `refresh_tokens` with `family_id` **reuse detection** (revokes whole family on replay).
- **Email OTP:** 6-digit codes stored as `SHA-256` hashes in `one_time_codes` with 10-min TTL and max 5 attempts.
- **API Hardening:** `@fastify/helmet@13.2.1`, `@fastify/cors@11.4.3` strict origin allowlist, `@fastify/rate-limit@10.x` per IP and per account, parameterized SQL only, zero PII/tokens in logs, `audit_log` for auth/security events.
- **Mobile Hardening:** `android:allowBackup="false"`, `android:usesCleartextTraffic="false"`, SQLCipher DB + Keystore secrets, biometric/PIN app lock (`@capgo/capacitor-native-biometric@9.0.1`) with `FLAG_SECURE` hide-in-recents on Android, explicit Gemini privacy disclosure (meal text/photos sent to user's Gemini project), and full account/data purge (`DELETE /v1/account`) + export (`GET /v1/account/export`).

## Alternatives Considered

- **Long-lived JWT without rotation:** Cannot revoke compromised mobile sessions cleanly.
- **Unencrypted SQLite + SharedPreferences:** Fails OWASP MASVS-STORAGE-1.

## Consequences

- Full compliance baseline across mobile storage, transport, auth, and user data rights.
