# NutriTrack AI — Phase 9 Hardening & Release Checklist

## 1. Security Verification (`docs/SECURITY.md`)

- [x] **Secrets Isolation:** JWT tokens, SQLCipher passphrase, and user Gemini API key stored via `@aparajita/capacitor-secure-storage` (`apps/mobile/src/lib/keystore.ts`); never written to SQLite, MySQL, or git.
- [x] **Mobile Storage:** SQLite encrypted with SQLCipher on native Android (`@capacitor-community/sqlite`); Web/PWA fallback uses WASM `jeep-sqlite`. One-time IndexedDB migration implemented in `apps/mobile/src/db/`.
- [x] **Android Manifest & ProGuard Hardening:** `android:allowBackup="false"`, `android:usesCleartextTraffic="false"`, `android:screenOrientation="portrait"` verified in `apps/mobile/android/app/src/main/AndroidManifest.xml`; `minifyEnabled true` + `shrinkResources true` enabled in release build.
- [x] **Backend Hardening (`apps/api`):** Argon2id password hashing, 15m JWT access tokens + 30d rotating refresh tokens with reuse detection, SHA-256 OTP hashing with attempt limits, Helmet, CORS allowlist, per-IP/account rate limits, parameterized Kysely SQL queries, Pino log redaction, and `audit_log`.
- [x] **Supply-Chain & Static Scan:** Replaced `xlsx` with `write-excel-file` (`4.1.17`); `pnpm audit --audit-level=high` exited `0` (0 high/critical vulnerabilities). Static scan across `apps/mobile/src` and `apps/api/src` found zero `dangerouslySetInnerHTML`, `eval`, or `innerHTML` sinks.

## 2. Accessibility & Design System (`DESIGN_SYSTEM.md`)

- [x] **Cobalt Glass Token Guard:** `pnpm check:design` enforces tokenized colors/styles (zero raw hex codes or inline styles outside token files).
- [x] **73/73 Screens Mapped:** All Light & Dark screens `1.1`–`8.9` mapped in `docs/SCREEN_MAP.md` using shared primitives in `apps/mobile/src/components/ui/`.
- [x] **Mobile Touch & Viewport:** `e2e/app.spec.ts` verifies clean rendering at `390x844` mobile viewport without horizontal overflow.

## 3. Performance & Bundle Split

- [x] **Route & Excel Code Splitting:** Feature routes (`onboarding`, `settings`, `insights`, `/__kitchen-sink`) and Excel generation (`write-excel-file/universal-single-thread`, `73.75 kB` / `20.57 kB` gzip) are dynamically imported; Vite vendor chunking separates React (`vendor-react` `258.28 kB` / `85.21 kB` gzip), Zod, Router/Query, SQLite, Capacitor, and icons (`index` entry bundle: `92.63 kB` / `22.38 kB` gzip). Zero chunks exceed Vite's `500 kB` threshold.

## 4. Verified Build & Test Gate

- [x] `pnpm check` (`typecheck`, `lint`, `check:design`, `packages/shared` 5 tests, `apps/api` unit tests, `apps/mobile` 12 files / 30 tests) — **PASS**.
- [x] `pnpm build` (shared, api, Vite mobile production bundle) — **PASS**.
- [x] `pnpm --filter @nutritrack/mobile exec playwright test` (2/2 Chromium E2E tests at `390px`) — **PASS**.
- [x] `pnpm audit --audit-level=high` — **PASS (0 high/critical findings)**.
- [x] Android Capacitor sync + Gradle `./gradlew assembleDebug bundleRelease` — **PASS** (`app-debug.apk` 23M, `app-release.aab` 11M built with `compileSdkVersion 35`, `minSdkVersion 24`).
- [ ] Play Store Release Signing & Docker MySQL Integration Suite: Set release keystore env vars for production Play signing and run `pnpm --filter @nutritrack/api test:int` in Docker/CI (local workstation lacks `docker`).
