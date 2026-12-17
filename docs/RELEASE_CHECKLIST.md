# NutriTrack AI — Phase 9 Hardening & Release Checklist

## 1. Security Verification (`docs/SECURITY.md`)

- [x] **Secrets Isolation:** JWT tokens, SQLCipher passphrase, and user Gemini API key stored via `@aparajita/capacitor-secure-storage` (`apps/mobile/src/lib/keystore.ts`); never written to SQLite, MySQL, or git.
- [x] **Mobile Storage:** SQLite encrypted with SQLCipher on native Android (`@capacitor-community/sqlite`); Web/PWA fallback uses WASM `jeep-sqlite`. One-time IndexedDB migration implemented in `apps/mobile/src/db/`.
- [x] **Android Manifest & ProGuard Hardening:** `android:allowBackup="false"`, `android:usesCleartextTraffic="false"`, `android:screenOrientation="portrait"` verified in `apps/mobile/android/app/src/main/AndroidManifest.xml`; `minifyEnabled true` + `shrinkResources true` enabled in release build.
- [x] **Backend Hardening (`apps/api`):** Argon2id password hashing, 15m JWT access tokens + 30d rotating refresh tokens with reuse detection, SHA-256 OTP hashing with attempt limits, Helmet, CORS allowlist, per-IP/account rate limits, parameterized Kysely SQL queries, Pino log redaction, and `audit_log`.
- [x] **Supply-Chain & Static Scan:** Replaced `xlsx` with `write-excel-file` (`4.1.17`) and pinned transitive `minimatch` to `11.0.13` via `pnpm-workspace.yaml` overrides (`GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`); `pnpm audit --audit-level=moderate` exited `0` (0 known vulnerabilities). Static scan across `apps/mobile/src` and `apps/api/src` found zero `dangerouslySetInnerHTML`, `eval`, or `innerHTML` sinks.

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
- [x] `pnpm audit --audit-level=moderate` — **PASS (`No known vulnerabilities found`)**.
- [x] Android Capacitor sync + Gradle `./gradlew assembleDebug bundleRelease` — **PASS** (`app-debug.apk` 23M, `app-release.aab` 11M built with `compileSdkVersion 35`, `minSdkVersion 24`).
- [ ] Play Store Release Signing & Plain MySQL Integration Suite: Set release keystore env vars for production Play signing and run `TEST_DATABASE_URL=... pnpm --filter @nutritrack/api test:int` against a dedicated MySQL 8.4 test database.

## 5. R8 / ProGuard Release Smoke-Test Checklist (Physical Device / Emulator)

Install a signed R8 release APK (`bundletool build-apks --bundle=app-release.aab ... --mode=universal`) and verify every native JNI/reflection path survives minification (`apps/mobile/android/app/proguard-rules.pro`):

- [ ] **SQLCipher Open / Read / Write:** Launch cold release build -> complete `Start locally` / onboarding -> log a meal + water + weight entry -> force-stop & reopen app -> verify `Today` rollup + history persist and inspect `adb logcat` for zero `UnsatisfiedLinkError` / `net.zetetic` / SQLCipher passphrase errors.
- [ ] **Secure Storage Read / Write:** In `Settings -> Smart Log`, save a Gemini API key -> tap `Test connection` -> enable & disable Biometric App Lock in `Settings -> Privacy & security` -> force-stop & reopen -> verify Keystore reads key cleanly without stripping `com.aparajita.capacitor.securestorage.*` or Google Tink classes.
- [ ] **Local Notifications:** In `Settings -> Reminders`, grant Android 13+ notification permission and schedule a daily meal reminder -> verify notification fires at scheduled time and opening it launches `MainActivity` without `ClassNotFoundException` on `com.capacitorjs.plugins.localnotifications.*`.
- [ ] **Background Sync Runner:** Sign in -> enable Airplane mode -> log water/weight (`outbox` queued) -> disable Airplane mode and background app for WorkManager interval (or foreground trigger) -> verify `@capacitor/background-runner` (`io.ionic.backgroundrunner.*`, `libandroid_js_engine.so`) flushes `/v1/sync/push` cleanly.
