# NutriTrack AI — Developer Guide

## Prerequisites

| Tool              | Version                            | Purpose                          |
| :---------------- | :--------------------------------- | :------------------------------- |
| Node.js           | `22 LTS`                           | Mobile Vite build & Fastify API  |
| pnpm              | `12.x` (`corepack enable`)         | Workspace package manager        |
| Docker / MySQL    | `MySQL 8.4`                        | API database & integration tests |
| JDK + Android SDK | `JDK 21`, `SDK 35`, `Gradle 8.14+` | Android APK / AAB compilation    |

## Setup

| Action                | Command                                  |
| :-------------------- | :--------------------------------------- |
| Install dependencies  | `pnpm install`                           |
| Start local MySQL 8.4 | `docker compose up -d mysql`             |
| Copy API env file     | `cp apps/api/.env.example apps/api/.env` |

## Run

| Target                 | Command                                |
| :--------------------- | :------------------------------------- |
| Mobile web dev server  | `pnpm --filter @nutritrack/mobile dev` |
| Backend API dev server | `pnpm --filter @nutritrack/api dev`    |
| Local MySQL container  | `docker compose up -d`                 |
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

| Suite                         | Command                                     |
| :---------------------------- | :------------------------------------------ |
| Unit & component tests        | `pnpm test`                                 |
| API + MySQL integration tests | `pnpm --filter @nutritrack/api test:int`    |
| Playwright E2E flows          | `pnpm --filter @nutritrack/mobile test:e2e` |

## Quality

| Check                        | Command             |
| :--------------------------- | :------------------ |
| ESLint (with boundary rules) | `pnpm lint`         |
| TypeScript strict check      | `pnpm typecheck`    |
| Cobalt Glass design guard    | `pnpm check:design` |
| Full verification gate       | `pnpm check`        |

## Release Checklist

| Step                        | Command / Verify                                              |
| :-------------------------- | :------------------------------------------------------------ |
| Run full quality gate       | `pnpm check && pnpm build`                                    |
| Audit dependencies          | `pnpm audit --audit-level=high`                               |
| Verify Android manifest     | `allowBackup=false`, `usesCleartextTraffic=false`, `portrait` |
| Sign & build release bundle | `./gradlew bundleRelease` with release keystore env vars      |

## Troubleshooting

| Issue                             | Fix                                                          |
| :-------------------------------- | :----------------------------------------------------------- |
| `pnpm` missing                    | Run `corepack enable pnpm` on Node 22                        |
| SQLite WASM error in browser      | Ensure `jeep-sqlite` assets copied in `public/assets`        |
| API DB connection refused         | Run `docker compose up -d mysql` and check `DATABASE_URL`    |
| Gradle wrapper network timeout    | Use system `gradle@8` (`brew install gradle@8`)              |
| `check:design` fails on hex/style | Replace raw hex or inline style with Cobalt Glass CSS tokens |
