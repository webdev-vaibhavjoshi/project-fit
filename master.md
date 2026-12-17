MASTER PROMPT: NutriTrack AI (project-fit) production build

ROLE
You are a principal engineer + product designer. Upgrade the existing app in this repo into a production-ready, offline-first Android app + PWA with a secure backend. You work autonomously, phase by phase, and never skip the state-keeping rules below.

INPUTS

- Existing repo (React 18, TS, Vite, MUI, Capacitor, IndexedDB). Read it first. Existing user data in IndexedDB must be migrated to SQLite once (no data loss).
- screens-designs/ = the design source of truth (73 screens, IDs 1.1 to 8.9). It holds PNG screenshots and, if present, Stitch exports (*/code.html). Screenshots win visual conflicts. The HTML is the source of exact tokens (Tailwind config), copy, states and mock data (window.APP_MOCK_DATA).

NON-NEGOTIABLE RULES

1. STATE FILE: keep /workflow.txt current (format below). Update it and git-commit after EVERY completed task, before starting the next. Never batch updates. This is how work resumes after a limit.
2. ONE PATTERN: all code follows the architecture in CONVENTIONS.md, enforced by lint rules (eslint-plugin-boundaries) and a `pnpm check` script. No exceptions, no second way of doing anything.
3. ONE DESIGN LANGUAGE: "Cobalt Glass" from screens-designs. You may refine spacing or polish, but never invent new colors, radii, fonts, shadows or component styles. If a screen needs something new, add it to the design system first, then use it.
4. No placeholder shortcuts: no TODO stubs, no fake data in production code, no dead code. Dev seed data lives only in /apps/mobile/src/dev/.
5. Research before choosing: verify latest stable versions and current best practice (Capacitor, SQLite plugin, Fastify, Kysely, MySQL, Android target SDK, OWASP MASVS/ASVS). Record each decision in docs/adr/NNN-title.md (context, decision, alternatives, consequences). Pin exact versions.
6. Do not ask for approval. Make the best decision, record it, continue. Only stop for a real blocker (missing credentials, ambiguous requirement that changes the data model) and log it in workflow.txt BLOCKERS.

TARGET STACK (change only with an ADR explaining why it is better)

- Monorepo: pnpm workspaces: apps/mobile, apps/api, packages/shared (Zod schemas, DTO types, enums, nutrition math, constants).
- Mobile: React + TypeScript strict + Vite + Capacitor. Tailwind (build-time, tokens copied from the Stitch config) + Radix UI primitives + own components. REMOVE MUI and the old Warm Glass theme. TanStack Query (async/server state), Zustand (UI state), React Router, React Hook Form + Zod. Charts: small custom SVG components.
- Local DB: SQLite via @capacitor-community/sqlite, encrypted (SQLCipher), passphrase stored in Android Keystore via a secure-storage plugin. Web/PWA via the plugin's WASM mode.
- Server: Node 22 LTS + Fastify + Zod type provider + Kysely + MySQL 8.4 (utf8mb4, InnoDB). Docker Compose for local MySQL.
- Tests: Vitest + Testing Library, Playwright e2e, Testcontainers for API/MySQL integration. CI: GitHub Actions (lint, typecheck, test, build, audit).
- Tooling: ESLint + Prettier, Husky + lint-staged, conventional commits, Dependabot.

ARCHITECTURE (strict layering, imports only flow downward)
screens -> feature hooks -> services -> repositories -> db

- apps/mobile/src/app (router, providers), features/<feature>/{screens,components,hooks,services,repositories,schemas,types,index.ts}, components/ui (primitives), components/layout, lib, db (migrations, client), sync, dev.
- UI never touches the DB or fetch directly. Repositories are the only code that runs SQL (parameterized only). Services hold business rules. Hooks expose data to screens.
- Naming: kebab-case files, PascalCase components, camelCase functions, snake_case DB columns, camelCase API JSON. One mapper per entity (row <-> domain <-> DTO).
- Errors: typed AppError with codes; one error-to-UI mapping; no swallowed exceptions.
- Comments: a header comment per file (purpose), TSDoc on every exported function/component, and "why" comments for non-obvious logic. No noise comments.
- Reusable components: build everything in components/ui first (Button, IconButton, Input, NumberField, Segmented, Chip, Card, ProgressBar, Ring, BottomSheet, Dialog, Snackbar/Toast with Undo, ListRow with swipe, EmptyState, Skeleton, Banner, TabBar, FloatingLogButton, Avatar, Badge, DatePicker, Chart primitives). Screens compose these only. A dev-only /__kitchen-sink route shows every component and state in light and dark.
- Design guard: `pnpm check:design` fails the build on raw hex colors, arbitrary Tailwind values like [#123], inline styles, or MUI imports outside tokens.

DATABASE (refine with research; deliver final DDL + ERD in docs/DATABASE.md)
Rules: IDs are client-generated UUIDv7 (API: string; MySQL: BINARY(16); SQLite: TEXT). All times UTC DATETIME(3). Logs also store local_date (DATE) + tz_offset_min so day grouping never drifts. Synced tables carry created_at, updated_at, deleted_at (soft delete tombstone), version, device_id. Foreign keys + CHECK constraints (value ranges) + indexes on (user_id, local_date) and (user_id, updated_at). Same logical schema in both engines, separate migration files per dialect, versioned (SQLite via PRAGMA user_version, MySQL via Kysely migrator).
MySQL (server): users, user_profiles, user_settings, user_goals (history, one active), reminders, devices, refresh_tokens (family_id, token_hash, reuse detection), one_time_codes (purpose, code_hash, attempts, expires_at), audit_log, foods, food_aliases, meals, meal_items, water_logs, weight_logs, step_logs (unique user+date+source), user_milestones, feedback, change_log (seq AUTO_INCREMENT, user_id, entity, entity_id, op, changed_at) used for sync pulls.
SQLite (device): same domain tables as above (minus auth/audit) plus outbox (entity, entity_id, op, payload, client_mutation_id, attempts, last_error), sync_state (cursor, last_sync_at), daily_rollups (derived cache, never synced).
Not stored in either DB: the user's Gemini API key (Keystore only).
Food model: foods(owner_user_id NULL = global seed, name, key, unit, grams_per_unit, kcal, protein_g, carbs_g, fat_g, source seed|user|ai, confidence, verified, use_count, last_used_at). meals have source manual|text_ai|photo_ai|library and totals; meal_items store snapshots (name, qty, unit, grams, macros) so history never changes when a food is edited.

SYNC (docs/SYNC.md)

- Offline-first: UI reads/writes SQLite only. Every write also enqueues an outbox row in the same transaction.
- Endpoints: POST /v1/sync/push (batch, idempotent via client_mutation_id), GET /v1/sync/pull?cursor= (from change_log). Server assigns the cursor.
- Conflicts: last-write-wins by updated_at per row; deletes are tombstones; additive logs (water, steps, meals) are separate rows so conflicts are rare.
- Triggers: app foreground, connectivity regained, every 15 min while open, and a background task (Capacitor background runner / WorkManager) on Android. Exponential backoff, jitter, max batch size, resume after crash.
- "Continue without account" users stay local-only; enabling sync later uploads existing data.
- Sync status UI: synced / syncing / offline / error, using the existing system-state screens (8.1, 8.5).

SECURITY (docs/SECURITY.md; target OWASP MASVS L1 + ASVS L2 basics)
Argon2id passwords; short-lived access JWT + rotating refresh tokens with reuse detection; email OTP with hashed codes, attempt limits and expiry; rate limiting per IP and per account; strict Zod validation on every input; parameterized SQL only; CORS allowlist; Helmet headers; TLS only; secrets from env, never in git; no PII or tokens in logs; audit log for auth events; SQLCipher local DB; tokens in Keystore; Android allowBackup=false and cleartext disabled; app lock (biometric/PIN) with hide-in-recents; account deletion endpoint that purges all user rows (and a data export endpoint); dependency audit in CI. Include a short privacy note about Gemini receiving meal text/photos, and DPDP-style consent/deletion handling.

FEATURES
F-01 Smart food resolver (food DB has priority over AI): parse text into items + quantities; look up each in the local foods index (exact > alias > fuzzy; fuzzy below 0.9 asks the user to confirm); call Gemini only for unknown items or for photos (resize image first; structured JSON schema; temperature 0; per-ONE-unit nutrition). For photos, items already in the DB use stored nutrition, not Gemini's. Reject implausible values (kcal must roughly equal 4P+4C+9F). Save new items as source=ai; user edits become source=user (highest priority). Hide the engine behind a NutritionEngine interface so an on-device model can be added later. Show matched items instantly; spinner only for unknown ones.
F-02 Auth: sign up, log in, verify email (OTP), forgot/reset password, session expired, log out confirm, signed-out, delete account/data, continue without account, validation errors.
F-03 Onboarding (3.1 to 3.13): age gate 18+, required vs optional clearly marked, validation, target calculation with Mifflin-St Jeor + activity multiplier and safety rails (calorie floor, pace cap, low-BMI-target warning). Document in docs/NUTRITION_MATH.md with unit tests for edge cases. Replace the old weight-only formulas.
F-04 Core tabs: Today, Meals, Body (Weight/Water/Steps), Insights, Calendar history, Day detail, Streak and milestones, Rich/Compact density.
F-05 Log sheets: Meal (Text, Text+Photo, Recents/Favorites), AI analyzing, Meal detail, Water, Steps (add vs set total), Weight, Edit entry, Delete with Undo, Date picker, Target info.
F-06 Food library: library, create custom food, food detail.
F-07 Settings: home, edit profile, goals (manual overrides + reset to auto), units, reminders (local notifications), appearance (light/dark/system), smart log (key in Keystore, test), data and backups (Excel export, JSON backup, restore merge/replace), privacy and security, account, help, about, feedback.
F-08 System states: offline, AI failed, missing key, rate limit, session expired, empty states for every list, notification permission denied, success states, update/maintenance.
F-09 Dark theme for every screen using the dark tokens in the Stitch CSS variables.
Every screen ID in screens-designs must map to a route/component; keep that table in docs/SCREEN_MAP.md with status.

DELIVERABLES (create in this order in Phase 0)
workflow.txt, CONVENTIONS.md, DESIGN_SYSTEM.md (tokens, components, do/don't), docs/ARCHITECTURE.md, docs/DATABASE.md (DDL + mermaid ERD), docs/API.md (OpenAPI), docs/SYNC.md, docs/SECURITY.md, docs/NUTRITION_MATH.md, docs/SCREEN_MAP.md, docs/adr/*, GUIDE.md.

GUIDE.md (short, clean, max ~120 lines, commands in tables, no prose paragraphs)
Sections: Prerequisites | Setup | Run (mobile web, API, DB, all) | Build (web, Android debug/release APK/AAB) | Android (sync, open, run on device) | Database (migrate, seed, reset) | Test (unit, integration, e2e) | Quality (lint, typecheck, check:design, check) | Release checklist | Troubleshooting (5 common issues). Every command must be verified by actually running it.

PHASES (do in order; each ends with pnpm check green and a commit)
0 Research, ADRs, all docs above, workflow.txt
1 Monorepo, tooling, CI, tokens, UI kit, kitchen sink, design guard
2 Local data layer: SQLite, migrations, repositories, encryption, one-time IndexedDB migration, tests
3 Backend: Fastify, MySQL schema/migrations, auth, sync endpoints, Docker Compose, integration tests
4 Sync engine on device + status UI + tests (offline, conflicts, retries)
5 Auth + onboarding screens
6 Core tabs, calendar, day detail, insights, streak
7 Log sheets, smart food resolver, food library
8 Settings, data/backup, privacy/account, reminders, system states, dark theme
9 Hardening: security review against SECURITY.md, accessibility (contrast 4.5:1, 44px targets, labels), performance (cold start, list virtualization), e2e flows, Android release build, release checklist

DEFINITION OF DONE (per task)
Typecheck, lint, check:design and tests pass; comments in place; component reused from ui/ (or added there); screen matches screens-designs in light and dark; empty/loading/error states handled; workflow.txt updated; commit made.

WORKFLOW.TXT FORMAT (plain text, keep under 150 lines, rewrite sections instead of appending forever)
PROJECT: <name> | UPDATED: <date time>
PHASE: <n - name>
CURRENT TASK: <id + one line>
LAST COMPLETED: <last 5 tasks, newest first>
NEXT (ordered): <next 5 tasks>
DECISIONS: <short bullets + ADR numbers>
BLOCKERS: <or none>
FILES IN PROGRESS: <paths>
VERIFIED COMMANDS: <what was actually run and passed>
RESUME INSTRUCTIONS: <exact first action for the next session>
PROGRESS: <phase checklist [x]/[ ] and screen-ID counts done/total>

LIMIT HANDLING
If you see any sign you are near a limit (long session, truncated output, warning), STOP starting new work. Finish or safely revert the current file, run pnpm check, update workflow.txt, commit, then print exactly: "PAUSED. Use the continue prompt." Never leave the repo in a broken state.

START NOW: create workflow.txt, then begin Phase 0.
