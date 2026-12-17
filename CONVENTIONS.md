# Engineering Conventions

Every line of code in `project-fit` follows **one pattern**, enforced by ESLint (`eslint-plugin-boundaries`), TypeScript `strict: true`, Prettier, and `pnpm check`.

## 1. Monorepo Layout

- `packages/shared` — Zero-runtime-framework domain core: Zod schemas, DTO types, enums, error codes, UUIDv7 utilities, nutrition math.
- `apps/mobile` — Offline-first React + Capacitor Android/PWA app.
- `apps/api` — Fastify 5 + Kysely + MySQL 8.4 API server.

## 2. Strict Layering (Downward Imports Only)

```
screens -> feature hooks -> services -> repositories -> db
```

- **Mobile feature layout:** `apps/mobile/src/features/<feature>/{screens,components,hooks,services,repositories,schemas,types,index.ts}`
- **Cross-feature imports:** Import only from another feature's public `index.ts` barrel, never internal files.
- **UI isolation:** `screens/` and `components/` NEVER import `db/`, `repositories/`, or `fetch`. They call feature `hooks/` (which wrap TanStack Query + `services/`).
- **SQL isolation:** `repositories/` are the ONLY files allowed to execute SQL (100% parameterized queries; zero string interpolation).
- **API layout:** `routes` (Zod schema + controller) -> `services` (business logic + transactions) -> `repositories` (Kysely SQL) -> `db`.

## 3. Naming & Mapping

- **Files:** `kebab-case.ts` / `kebab-case.tsx` (e.g., `meal-log-repository.ts`, `today-screen.tsx`).
- **Components & Types:** `PascalCase` (`PrimaryButton`, `MealEntry`).
- **Functions & Variables:** `camelCase` (`calculateDailyTargets`).
- **Database Columns:** `snake_case` (`local_date`, `protein_g`, `updated_at`).
- **API JSON Fields:** `camelCase` (`localDate`, `proteinG`, `updatedAt`).
- **Mappers:** Exactly one mapper module per entity converting `Row <-> Domain <-> DTO`.

## 4. Errors & Logging

- Throw typed `AppError` (`code`, `message`, `httpStatus`, `cause`, `retryable`) from `packages/shared`.
- One centralized error-to-UI mapper on mobile and one global error handler on Fastify.
- Never swallow exceptions (`catch {}` is forbidden).
- Never log PII, passwords, OTP codes, JWTs, refresh tokens, DB passphrases, or Gemini API keys.

## 5. Comments & Documentation

- Top-of-file header comment (`/** @file Purpose of module */`).
- TSDoc (`/** ... */`) on every exported function, class, type, and React component.
- Inline comments explain _why_ (non-obvious invariants/trade-offs), never _what_.

## 6. UI & Design Guard

- Screens compose primitives from `apps/mobile/src/components/ui` and `apps/mobile/src/components/layout` only.
- Zero `@mui/*` imports, zero raw `#hex` literals, zero Tailwind arbitrary values like `[#123]`, and zero inline `style={{...}}` in components (verified by `pnpm check:design`).
- Every interactive control >= `44x44px`; `aria-label` required on icon-only buttons; text contrast >= `4.5:1`.

## 7. Quality Gate (`pnpm check`)

Every commit and phase ends with `pnpm check` passing:

1. `pnpm typecheck`
2. `pnpm lint` (includes `eslint-plugin-boundaries`)
3. `pnpm check:design`
4. `pnpm test`
