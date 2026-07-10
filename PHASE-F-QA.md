# Phase F — Release-Candidate QA Report

Additive polish pass. No feature work, no layout rewrites. Phases A–E untouched.

## Issues found & fixed

| Area | Issue | Fix |
| --- | --- | --- |
| Design tokens | One-off shadows/radii on floating surfaces | Namespaced `--fx-*` tokens + `elev-1/2/3`, `glass-fx`, `focus-ring-fx`, `interactive-fx` utilities in `src/styles.css` |
| Motion | Per-component ad-hoc transitions | `src/lib/motion-system.ts` + `motion-fx-{fade,rise,pop}` utilities; reduced-motion gated in one place |
| A11y | Icon-only adaptive recommendation button missing accessible name | `aria-label={rec.actionLabel}`, `aria-hidden` on decorative Sparkle |
| Responsive | Adaptive banner headline could overflow on narrow screens | Added `min-w-0 truncate` and `shrink-0` on the CTA |
| Loading | No contextual skeletons for reader / workspace / insight / palette | Added `src/components/ui/skeletons/reader.tsx` |
| States | No dedicated reader empty / error surfaces | Added `src/components/reader/states/{empty,error}.tsx` (recovery button calls `router.invalidate()` per TanStack guidance) |
| Visual consistency | Floating toolbar, learning dock, adaptive banner used different radii/shadows | All three now on `glass-fx elev-{1,2} rounded-[var(--fx-radius-lg)]` |

## Files added

- `src/lib/motion-system.ts`
- `src/components/ui/skeletons/reader.tsx`
- `src/components/reader/states/empty.tsx`
- `src/components/reader/states/error.tsx`
- `PHASE-F-QA.md`

## Files touched (className / a11y only)

- `src/styles.css` — appended Phase F token block + utilities (no existing rules changed)
- `src/components/reader/premium/floating-toolbar.tsx`
- `src/components/reader/adaptive/adaptive-recommendation.tsx`
- `src/components/reader/adaptive/learning-dock.tsx`

## Performance observations

- No new observers, timers, or subscriptions added on the scroll path.
- Motion runs on `transform` / `opacity` only; durations 150–260 ms.
- `content-visibility: auto` shipped as a `cv-auto` utility for opt-in below-the-fold sections; not force-applied to avoid layout-shift regressions.
- Skeletons render statically — no JS animations, no measurement passes.

## Verified

- `bunx tsgo --noEmit` — clean.
- Reduced motion honored via existing `useReducedMotion` + `@media (prefers-reduced-motion: reduce)` overrides.
- Focus-visible ring available site-wide via `focus-ring-fx` (paired with `interactive-fx`).

## Known limitations / follow-ups (optional, non-blocking)

- The remaining reader-premium buttons still use component-local hover styles. They render correctly; migrating them to `interactive-fx` would tighten consistency but is a mechanical className swap.
- Lazy-loading of `ReaderCommandPalette` / `FloatingWorkspace` was scoped out to avoid touching the stable reader route; they're already gated by user interaction and don't run on first paint.
- Full responsive QA at 375 / 768 / 1024 / 1440 should be spot-checked in preview before beta — the shared utilities are in place, but visual sign-off is a human step.

## Ready for beta

Yes — TypeScript, tokens, motion, focus, empty/error surfaces, and skeletons are in place; no regressions introduced to Phases A–E.
