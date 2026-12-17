# Design System — Cobalt Glass

Source of truth: `screen-designs/` (73 Stitch HTML exports). Visual conflicts are resolved strictly from `screen-designs/*/code.html`.

## 1. Typography

- **Display / Hero Numbers:** `Manrope` (`800` ExtraBold), tabular numerals (`tabular-nums`).
- **Headlines / Body / Labels:** `Inter` (`400`, `500`, `600`, `700`).
- **Scale:**
  - `display-lg`: `54px / 54px` (`-1.62px`, `800`)
  - `display-lg-mobile`: `32px / 32px` (`-0.96px`, `800`)
  - `headline-lg`: `24px / 30px` (`-0.4px`, `700`)
  - `title-lg`: `16px / 22px` (`600`) | `title-md`: `15px / 20px` (`600`)
  - `body-md`: `13px / 18px` (`500`) | `body-sm`: `13px / 18px` (`400`)
  - `label-lg`: `14px / 18px` (`600`) | `label-sm`: `12px / 16px` (`500`)

## 2. Color Tokens (CSS Variables + Tailwind Theme)

| Role                                          | Light (`[data-theme="light"]`)                | Dark (`[data-theme="dark"]`)                  |
| :-------------------------------------------- | :-------------------------------------------- | :-------------------------------------------- |
| `--page-bg`                                   | `linear-gradient(160deg, #DBE4FB, #F5F7FE)`   | `linear-gradient(160deg, #122566, #080F2E)`   |
| `--surface`                                   | `rgba(255,255,255,0.82)`                      | `rgba(255,255,255,0.08)`                      |
| `--surface-border`                            | `rgba(255,255,255,0.95)`                      | `rgba(255,255,255,0.14)`                      |
| `--control`                                   | `rgba(255,255,255,0.82)`                      | `rgba(255,255,255,0.08)`                      |
| `--panel`                                     | `rgba(20,30,40,0.045)`                        | `rgba(255,255,255,0.06)`                      |
| `--panel-border`                              | `rgba(20,30,40,0.08)`                         | `rgba(255,255,255,0.14)`                      |
| `--track`                                     | `rgba(20,30,40,0.12)`                         | `rgba(255,255,255,0.14)`                      |
| `--text` / `--text-muted`                     | `#0E1B45` / `#47557D`                         | `#F4F5F7` / `#A6B4D6`                         |
| `--primary` / `--primary-fg`                  | `#1D46C4` / `#FFFFFF`                         | `#7C9BFF` / `#080F2E`                         |
| `--protein` / `--carbs` / `--water` / `--fat` | `#1D46C4` / `#1F8A8A` / `#0E7C7B` / `#D08A1D` | `#7C9BFF` / `#3CC4C0` / `#3CC4C0` / `#EBB04E` |
| `--success` / `--warning` / `--danger`        | `#137A4B` / `#B25E09` / `#C62828`             | `#4ADE80` / `#FBBF24` / `#F87171`             |
| `--bar-dot`                                   | `#FFFFFF`                                     | `#080F2E`                                     |

## 3. Radii, Spacing & Motion

- **Radii:** `sm: 8px`, `DEFAULT: 16px`, `md: 22px`, `lg: 28px`, `card: 36px`, `full: 9999px`.
- **Spacing:** `gutter-xs: 4px`, `gutter-sm: 8px`, `gutter-row: 12px`, `gutter-panel: 14px`, `gutter-md: 16px`, `page-margin: 20px`, `card-pad: 22px`, `gutter-lg: 24px`.
- **Glass Surfaces:** `.cobalt-card` (`backdrop-filter: blur(26px) saturate(170%)`), `.cobalt-control`, `.cobalt-panel`, `.cobalt-track`, `.cobalt-tab-active`.
- **Motion:** `state-change: 120ms ease-out`, `surface-enter: 240ms cubic-bezier(0.2, 0, 0, 1)`; `prefers-reduced-motion` reduces all transitions/animations to `0.01ms`.

## 4. UI Kit Primitives (`apps/mobile/src/components/ui`)

`Button`, `IconButton`, `Input`, `NumberField`, `Segmented`, `Chip`, `Card`, `ProgressBar`, `Ring`, `BottomSheet`, `Dialog`, `Toast` (with Undo), `ListRow` (with swipe-to-delete), `EmptyState`, `Skeleton`, `Banner`, `TabBar`, `FloatingLogButton`, `Avatar`, `Badge`, `DatePicker`, `Chart` (`Sparkline`, `BarChart`, `RangeBand`).
All primitives and variants are showcased on the dev-only `/__kitchen-sink` route in Light and Dark themes.

## 5. Do / Don't

- **Do** use semantic CSS variables (`var(--primary)`, `var(--surface)`) and Tailwind theme tokens (`rounded-card`, `p-card-pad`, `gap-gutter-md`).
- **Do** maintain >= `44px` touch targets and `4.5:1` contrast in both Light and Dark themes.
- **Don't** introduce Warm Glass coral/peach colors, Material UI components, arbitrary Tailwind hex classes, or inline `style` objects.
