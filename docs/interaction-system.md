# Interaction System

The Experience System defines **what things look like**. The Interaction
System defines **how they feel**. Together they make Anusandhan feel like
one product built by one team.

This document is the source of truth. If a behaviour is listed here, do
not invent a new one for a specific page — reach for the shared token,
utility, or primitive.

## Design philosophy

Calm. Fast. Intentional. Minimal. Learning-first.
References: Apple, Linear, Notion, Arc, Raycast, Superhuman.
Not: typical AI chat products, gimmicky reveals, decorative loops.

## Motion tokens (single source)

Defined in `src/styles.css` and mirrored in `src/lib/motion-system.ts`.

| Token              | Value                              | Use                                       |
| ------------------ | ---------------------------------- | ----------------------------------------- |
| `--dur-fast`       | 150ms                              | Hover / press affordances                 |
| `--dur-quick`      | 180ms                              | Buttons, chips, small state swaps         |
| `--dur-base`       | 220ms                              | Cards, tabs, dialog fade                  |
| `--dur-calm`       | 320ms                              | Section reveals, drawer slide             |
| `--dur-slow`       | 480ms                              | Progress fills, celebration              |
| `--ease-standard`  | `cubic-bezier(0.2, 0, 0, 1)`       | Default                                   |
| `--ease-emphasized`| `cubic-bezier(0.3, 0, 0, 1)`       | Assertive enters (dialogs, sheets)        |
| `--ease-calm`      | `cubic-bezier(0.16, 1, 0.3, 1)`    | Long reveals, streaming                   |

**Never** hand-code raw durations or bezier curves in components. Use the tokens.

## Reduced motion

`@media (prefers-reduced-motion: reduce)` in `src/styles.css` neutralises
every `motion-fx-*` utility, `.interactive-fx`, and card lift. The three
Interaction System primitives below also fall back to the reduced form
automatically. Never gate reduced-motion behaviour in JS — style it.

## The one interaction language

| Surface           | Behaviour                                                                 |
| ----------------- | ------------------------------------------------------------------------- |
| Button hover      | Opacity 0.92, `--dur-fast`, `--ease-standard`.                            |
| Button press      | `scale(0.98)`, `--dur-fast`. (See `.interactive-fx` utility.)             |
| Focus ring        | `var(--fx-focus-ring)` via `:focus-visible`. Never `outline: none` alone. |
| Card hover        | 2–4px elevation via `mk-lift`. No translate, no bounce.                   |
| Tabs              | Underline / pill moves under `--dur-base` `--ease-standard`.              |
| Dialog            | Fade + `scale(0.96 → 1)`, `--dur-base` `--ease-emphasized`.               |
| Sheet / Drawer    | Slide from edge, `--dur-calm` `--ease-emphasized`. No bounce.             |
| Toast             | Rise + fade, `--dur-quick`. Auto-dismiss 4s (destructive = manual).       |
| Tooltip           | Fade only, `--dur-fast`. No slide.                                        |
| Context menu      | Fade + micro-scale, `--dur-fast`.                                         |
| Accordion         | Radix collapsible height + fade, `--dur-base`.                            |
| Route transition  | `<RouteFade>` in `_authenticated/route.tsx` — fade only, `--dur-base`.    |
| List insertion    | `motion-fx-rise` on the new row.                                          |
| Image             | `<FadeImage>` — opacity 0 → 1 on decode.                                  |
| Streaming text    | `<StreamingText>` — only the delta fades (existing text never re-mounts). |
| Upload progress   | Determinate bar, `--dur-slow`; end with a `motion-fx-pop` on the check.   |
| Success confirm   | Small check + one line of copy; no confetti, no full-screen overlay.      |

## Primitives (`@/components/interaction`)

- **`<RouteFade>`** — mounted once around `<Outlet />` in
  `src/routes/_authenticated/route.tsx`. Keyed by `pathname`, so every
  navigation cross-fades instead of white-flashing. Zero layout impact.
- **`<FadeImage>`** — drop-in replacement for `<img>` that fades in when
  pixels decode. Use for hero art, avatars, generated illustrations, PDF
  previews. Always pass width/height (or wrap in `aspect-*`) to prevent
  CLS.
- **`<StreamingText>`** — for any progressively-growing AI response.
  Splits on running length so the previous text is untouched and only
  the newly-appended run animates. No scroll jumps, no reflow of
  already-rendered content.

## Loading experience

- Skeletons over spinners on page bodies. Use `CanvasSkeleton*`
  (`@/components/canvas`) or `ThemedLoader` (`@/components/system`).
- Preserve panel width while loading — never collapse the right rail.
- Spinners (`<Loader2>`) only inside `<Button disabled>` micro-states.

## Empty states

Every empty surface must teach. Use `ThemedEmptyState` with a preset
from `COPY.empty`, or `EmptyState` (canvas) with:

1. What this section is for (one line).
2. How to start (one primary action).
3. Optional: a keyboard shortcut or example.

Never ship "No data." or "Nothing here."

## Success and error states

- **Success** — brief, one-line confirmation via `toast.success(...)`
  from `sonner`. No blocking modal, no animation loop.
- **Error** — always use `<ErrorState kind=… onRetry=…>`
  (`@/components/system`). Every catch surfaces cause + recovery.
  Never dead-end.

## Forms

- Validate on blur, not on every keystroke. Show inline help under the
  field.
- Tab order matches visual order. Every input has a label (visible or
  `aria-label`).
- Submit buttons show `<Loader2 className="animate-spin" />` + disabled
  state during submission. On success, toast + reset focus to the
  natural next control.

## Search

- Instant client-side filter on lists ≤ 200 rows; server search
  otherwise (debounced 200ms).
- Keyboard: `↑ ↓` to move, `Enter` to select, `Esc` to close.
- Highlight matched substrings. Show recent + suggested when the query
  is empty. Empty results show the empty-state pattern above.

## Accessibility

- Keyboard-first. Every interactive element reachable via `Tab`, in
  DOM order.
- `:focus-visible` ring on everything focusable — never suppressed.
- Icon-only buttons carry `aria-label`.
- Live regions (`aria-live="polite"`) for streamed content and
  toasts. Toasts already do this via `sonner`.
- Reduced motion honored globally (see above).

## Performance

- Route-level code splitting via TanStack Router — already default;
  keep heavy modules (`three`, `pdf.js`, editor bundles) behind
  `lazy()`.
- `cv-auto` utility for long lists / feeds to skip off-screen paint.
- Never place expensive computations in render — memoise or move to a
  loader.
- `<FadeImage>` uses `loading="lazy"` and `decoding="async"` by default.

## Governance

- New behaviour must map to a row in "The one interaction language."
  If none fits, add a row here first, then implement.
- No bespoke motion utilities inside route or component files. Add to
  `src/styles.css` under a `@utility` name.
- Reviewer's rule: a PR that hand-codes a duration, bezier curve, or
  bespoke fade **fails review** — cite this document and swap for the
  shared token or primitive.
