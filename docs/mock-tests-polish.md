# Mock Test — Polish System

A single, small primitive layer that makes the Dashboard → Studio → Player →
Result → Review experience feel like one flagship product instead of five
loosely related pages.

Import from `@/components/mock-tests/shared/polish`.

## Design language (non-negotiable)

- **Surface**  `bg-[#faf7f1]` (warm white). Dark mode: `bg-slate-950`.
- **Card**     3xl radius, hairline border (`border-black/[0.04]`), two-stop
              soft shadow. Hover raises the second shadow only — no scale, no
              translate.
- **Type**     Headings: `font-semibold tracking-tight` (20–24px). Body:
              `text-sm leading-relaxed text-slate-600`.
- **Accents**  Emerald (progress), Blue (intelligence), Amber (attention),
              Rose (mistakes). **Never purple, never violet.**
- **Motion**   `MOCK_EASE = [0.22,0.61,0.36,1]`, 300–350ms fades, 260/30 spring
              for interactive elements. Everything gates on
              `useReducedMotion()`.
- **Rhythm**   `space-y-8 md:space-y-10` between top-level sections. `gap-4`
              inside grids. `p-5` inside cards.

## Primitives

| Component            | Use for                                                       |
| -------------------- | ------------------------------------------------------------- |
| `SectionHeader`      | Every section title on every surface (eyebrow / title / action) |
| `Reveal`             | Section entrance (fade-up, reduced-motion aware)              |
| `CardSkeleton`       | Any card that fetches data                                    |
| `StatSkeleton`       | KPI tiles                                                     |
| `DashboardSkeleton`  | Full dashboard first paint                                    |
| `EmptyState`         | Zero-state for lists (attempts, tests, recommendations)       |
| `Kbd` / `KbdHint`    | Keyboard shortcut chips (Player especially)                   |
| `SrOnly`             | Screen-reader-only labels for icon buttons                    |

## Interaction rules

- **Focus**: every interactive element gets `MOCK_TOKENS.focusRing`. Never
  remove the ring; only style it.
- **Tap targets** ≥ 44px on mobile. Icon buttons use `min-h-11 min-w-11`.
- **Keyboard**: Player owns `F` (flag), `Shift+F` (focus), `Z` (zen), `C`
  (calculator), `B` (bookmark), `R` (Raman), `←/→` (nav), `1–4` (option).
  Show a `KbdHint` cluster in the Player intelligence panel — never a modal.
- **Micro-interactions**: hover raises shadow only. Active state uses opacity
  drop (`active:opacity-90`), not scale.
- **Loading**: never spinners on first paint. Use `DashboardSkeleton` /
  `CardSkeleton`. Spinners only for user-triggered async > 400ms.
- **Empty**: never a bare "No data". Always icon + title + one-line
  description + primary action.

## Mobile

- Multi-item header rows use the responsive-grid pattern from
  `responsive-layout-patterns`: `grid grid-cols-[minmax(0,1fr)_auto]` → `sm:flex`.
- Sticky headers use `bg-[#faf7f1]/85 backdrop-blur` — never fully opaque.
- Player bottom nav is sticky, `h-14`, taps are icon-only with `aria-label`.

## Accessibility

- One `<main>` per route (in the layout, not per view). Sub-sections use
  `<section aria-labelledby="…">`.
- Icon-only buttons — always `aria-label` (see `SrOnly` for text-inside
  cases).
- Live regions: Player timer uses `aria-live="polite"` only when < 60s.

## Adoption plan

1. **Dashboard** — spacing rhythm bumped to `space-y-8 md:space-y-10`;
   sections composed with `SectionHeader` where they own their own header
   already. Skeletons via `DashboardSkeleton` on first paint.
2. **Studio (Test Builder)** — 3-column layout keeps its rails; adopt
   `SectionHeader` + `Kbd` hint on the sticky footer's Create button.
3. **Player** — `KbdHint` cluster in the intelligence panel, `focusRing`
   everywhere, `EmptyState` for the review sub-tabs.
4. **Result** — replace ad-hoc `Section` primitive with `SectionHeader`;
   preserve `useCountUp` and existing motion.
5. **Review** — adopt `SectionHeader` + `EmptyState` on the mistakes /
   bookmarks filter rails.

Every polish PR must not add features. Only refine.
