# NutriTrack AI — Developer Guide

## Prerequisites

| Tool              | Version                            | Purpose                          |
| :---------------- | :--------------------------------- | :------------------------------- |
| Node.js           | `22 LTS`                           | Mobile Vite build & Fastify API  |
| pnpm              | `12.x` (`corepack enable`)         | Workspace package manager        |
| MySQL Server      | `MySQL 8.4` (plain local install)  | API database & integration tests |
| JDK + Android SDK | `JDK 21`, `SDK 35`, `Gradle 8.14+` | Android APK / AAB compilation    |

## Local Database

1. Install MySQL 8.4 natively (`brew install mysql@8.4` on macOS, official apt/yum repo on Linux).
2. Start MySQL and create databases + user:
   ```sql
   CREATE DATABASE nutritrack CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE nutritrack_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'nutritrack'@'127.0.0.1' IDENTIFIED BY 'change_me_local_password';
   GRANT ALL PRIVILEGES ON nutritrack.* TO 'nutritrack'@'127.0.0.1';
   GRANT ALL PRIVILEGES ON nutritrack_test.* TO 'nutritrack'@'127.0.0.1';
   FLUSH PRIVILEGES;
   ```
3. Configure `apps/api/.env` (`cp apps/api/.env.example apps/api/.env`) with `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` (or `DATABASE_URL`) and `TEST_DATABASE_URL`.
4. Run migrations & seed: `pnpm --filter @nutritrack/api db:migrate && pnpm --filter @nutritrack/api db:seed`.

## Setup

| Action               | Command                                    |
| :------------------- | :----------------------------------------- |
| Install dependencies | `pnpm install`                             |
| Copy API env file    | `cp apps/api/.env.example apps/api/.env`   |
| Migrate local MySQL  | `pnpm --filter @nutritrack/api db:migrate` |

## Run

| Target                 | Command                                |
| :--------------------- | :------------------------------------- |
| Mobile web dev server  | `pnpm --filter @nutritrack/mobile dev` |
| Backend API dev server | `pnpm --filter @nutritrack/api dev`    |
| Mobile + API together  | `pnpm dev`                             |

## Build

| Artifact                     | Command                                             |
| :--------------------------- | :-------------------------------------------------- |
| Web & API production bundles | `pnpm build`                                        |
| Android debug APK            | `cd apps/mobile/android && ./gradlew assembleDebug` |
| Android release APK/AAB      | `cd apps/mobile/android && ./gradlew bundleRelease` |

## Android

| Action                       | Command                                                                        |
| :--------------------------- | :----------------------------------------------------------------------------- |
| Sync web assets to Capacitor | `pnpm --filter @nutritrack/mobile cap:sync`                                    |
| Open Android Studio          | `pnpm --filter @nutritrack/mobile cap:open`                                    |
| Install debug APK via ADB    | `adb install -r apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` |

## Database

| Action                    | Command                                    |
| :------------------------ | :----------------------------------------- |
| Run API MySQL migrations  | `pnpm --filter @nutritrack/api db:migrate` |
| Seed global foods (MySQL) | `pnpm --filter @nutritrack/api db:seed`    |
| Reset API DB (dev only)   | `pnpm --filter @nutritrack/api db:reset`   |

## Test

| Suite                       | Command                                                        |
| :-------------------------- | :------------------------------------------------------------- |
| Unit & component tests      | `pnpm test`                                                    |
| API MySQL integration tests | `TEST_DATABASE_URL=... pnpm --filter @nutritrack/api test:int` |
| Playwright E2E flows        | `pnpm --filter @nutritrack/mobile test:e2e`                    |

## Quality

| Check                        | Command                             |
| :--------------------------- | :---------------------------------- |
| ESLint (with boundary rules) | `pnpm lint`                         |
| TypeScript strict check      | `pnpm typecheck`                    |
| Cobalt Glass design guard    | `pnpm check:design`                 |
| Security dependency audit    | `pnpm audit --audit-level=moderate` |
| Full verification gate       | `pnpm check`                        |

## Release Checklist

| Step                        | Command / Verify                                              |
| :-------------------------- | :------------------------------------------------------------ |
| Run full quality gate       | `pnpm check && pnpm build`                                    |
| Audit dependencies          | `pnpm audit --audit-level=moderate`                           |
| Verify Android manifest     | `allowBackup=false`, `usesCleartextTraffic=false`, `portrait` |
| Sign & build release bundle | `./gradlew bundleRelease` with env vars in `docs/SIGNING.md`  |

## Troubleshooting

| Issue                             | Fix                                                          |
| :-------------------------------- | :----------------------------------------------------------- |
| `pnpm` missing                    | Run `corepack enable pnpm` on Node 22                        |
| SQLite WASM error in browser      | Ensure `sql-wasm.wasm` exists in `apps/mobile/public/assets` |
| API DB connection refused         | Start local MySQL 8.4 service and verify `apps/api/.env`     |
| Gradle wrapper network timeout    | Use system `gradle@8` (`brew install gradle@8`)              |
| `check:design` fails on hex/style | Replace raw hex or inline style with Cobalt Glass CSS tokens |
