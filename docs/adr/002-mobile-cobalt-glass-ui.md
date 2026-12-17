# ADR-002: Mobile Stack, Cobalt Glass Design System & UI Architecture

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

The prior prototype used `@mui/material` and a custom "Warm Glass" CSS theme. The production specification and all 73 Stitch exports in `screen-designs/` mandate the **Cobalt Glass** design language (`Manrope` 800 display + `Inter` UI, light/dark surface tokens, custom SVG charts) with zero MUI dependencies and a strict design guard.

## Decision

1. **Remove `@mui/material` and `@emotion/*`** completely from `apps/mobile`.
2. **Styling:** Build-time **Tailwind CSS (`tailwindcss@4.3.5`, `@tailwindcss/vite@4.3.5`)** configured from the exact Cobalt Glass tokens in `screen-designs/*/code.html`, paired with headless accessible **Radix UI** primitives (`@radix-ui/react-dialog@1.3.x`, `@radix-ui/react-switch`, `@radix-ui/react-tabs`, `@radix-ui/react-popover`).
3. **State & Routing:** `@tanstack/react-query@5.108.7` for async/SQLite/sync queries, `zustand@5.1.0` for ephemeral UI state, `react-router-dom@7.18.8`, `react-hook-form@7.93.0` + `@hookform/resolvers`.
4. **Charts:** Lightweight custom SVG components (`BarChart`, `Sparkline`, `RingProgress`) using CSS variable tokens only.
5. **Design Guard (`pnpm check:design`):** Fails CI on raw `#hex` colors, Tailwind arbitrary color values (`[#...]`), `style={{...}}` inline styles (except computed dynamic widths/SVG transforms where documented or CSS custom properties), or `@mui` imports outside `tokens`.

## Alternatives Considered

- **Retaining MUI v6:** Adds ~250 kB gzipped bundle overhead and fights Cobalt Glass Tailwind tokens.
- **Third-party chart libraries (Recharts/MUI X):** Heavy bundle size and inconsistent backdrop/glass theming.

## Consequences

- Smaller bundle (~150 kB vs ~800 kB), instant cold start, pixel-faithful parity with `screen-designs/`, and strict lint/design enforcement.
