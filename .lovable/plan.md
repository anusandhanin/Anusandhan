# Phase F — Release Candidate Polish

Additive only. No feature changes, no layout rewrites. Phases A–E stay untouched.

## Guiding rules

- Every change goes through shared tokens/utilities — no per-component one-offs.
- Motion budget: 150–250ms, transform/opacity only, honor `prefers-reduced-motion` via existing `useReducedMotion`.
- Nothing new mounts on the hot reader scroll path.

## Work plan

### 1. Design-system tokens (`src/styles.css`)
Add a single Phase-F token block (namespaced `--fx-*` so nothing existing rebinds):
- Motion: `--fx-dur-fast/base/slow`, `--fx-ease-out`, `--fx-ease-spring`.
- Elevation: `--fx-shadow-1/2/3`, `--fx-blur-glass`.
- Focus ring: `--fx-focus-ring` (uses existing `--ring` color).
- Radii + icon sizes: `--fx-radius-sm/md/lg`, `--fx-icon-sm/md/lg`.
Expose Tailwind utilities via `@utility` (`focus-ring-fx`, `elev-1/2/3`, `glass-fx`, `motion-fx`).

### 2. Motion library (`src/lib/motion-system.ts`)
New file, additive. Exports:
- `fx` presets (`fadeIn`, `fadeSlide`, `pop`, `overlay`) as `{ className, style }`.
- `useMotionPreset(name)` — returns styles pre-gated by `useReducedMotion`.
- `TRANSITIONS` constants for durations/easings.
Wire the four already-mounted surfaces to consume presets: `FloatingToolbar`, `FloatingWorkspace`, `AdaptiveRecommendationBanner`, `ReaderCommandPalette`, `ReaderInsightCard`, `LearningDock`. Only className swaps — no structural edits.

### 3. Interaction states
Add shared `interactive` utility (`hover:opacity`, `active:scale-[0.98]`, `focus-visible:focus-ring-fx`, `disabled:opacity-50 disabled:pointer-events-none`, `motion-reduce:transition-none`). Apply to reader premium/intelligence/adaptive buttons that currently roll their own. No dead-click audit changes — buttons already wired.

### 4. Skeletons (`src/components/ui/skeletons/`)
Contextual skeletons for reader-adjacent surfaces only (rest of app already has them):
- `ReaderBodySkeleton`, `WorkspacePanelSkeleton`, `InsightCardSkeleton`, `CommandPaletteSkeleton`.
Swap generic spinners in the reader route + workspace/insight panels.

### 5. Empty & error states
Add `ReaderEmptyState`, `ReaderErrorState` (reuse existing `RecoveryPrompt` copy pattern) and mount inside the reader route's Suspense/Error boundaries. No new routes.

### 6. Accessibility sweep
- `aria-label` on every icon-only button in `reader/premium`, `reader/intelligence`, `reader/adaptive`.
- Focus-visible ring via `focus-ring-fx` utility.
- `prefers-reduced-motion` honored through motion presets.
- Verify single `<main>` on reader route.

### 7. Responsive QA
Manual pass at 375 / 768 / 1024 / 1440 using preview device viewport. Fix any clipping in `FloatingToolbar` / `LearningDock` via `min-w-0` + `truncate` per responsive-layout-patterns.

### 8. Performance
- Lazy-load `ReaderCommandPalette`, `FloatingWorkspace`, `MasteryPills`, `AdaptiveRecommendationBanner` via `React.lazy` + `Suspense` (they're off the critical scroll path).
- Confirm no new observers on the article scroll path.
- Add `content-visibility: auto` utility for below-the-fold reader sections.

### 9. Visual consistency
Normalize glass/shadow/radius on the six floating surfaces to `glass-fx elev-2 rounded-[var(--fx-radius-lg)]`.

### 10. Release checklist + QA report
- `tsgo` clean, production build clean.
- Playwright smoke on reader route (load, scroll, open palette, dismiss).
- Write `PHASE-F-QA.md` at repo root: issues found, issues fixed, perf notes, known limitations.

## Files touched (all additive or className-only)

New:
- `src/lib/motion-system.ts`
- `src/components/ui/skeletons/reader.tsx`
- `src/components/reader/states/empty.tsx`, `error.tsx`
- `PHASE-F-QA.md`

Edited (className / small wiring only):
- `src/styles.css` (append token block + `@utility` rules)
- `src/routes/_authenticated/read.$noteId.tsx` (Suspense wrappers, lazy imports, state mounts)
- `src/components/reader/premium/*` (utility class swaps, aria-labels)
- `src/components/reader/intelligence/{command-palette,insight-card}.tsx` (motion presets, skeletons)
- `src/components/reader/adaptive/{adaptive-recommendation,learning-dock}.tsx` (motion + interactive utility)

## Out of scope

- No new features, engines, or DB migrations.
- No changes to Phase A reader layout, typography, or markdown pipeline.
- No refactor of unrelated routes (marketing, admin, exam-hub) — those already have their own polish state.

Approve to build, or tell me which sections to trim/expand.
