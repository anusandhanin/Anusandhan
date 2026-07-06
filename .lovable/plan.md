## Scope

Redesign four surfaces of `ai.mock-tests.tsx` + `intelligence-view.tsx` (~2,000 lines) as a **presentation-only** pass. All exports from `@/lib/mock-tests` (`generateMockTest`, `scoreAttempt`, `loadTests`/`saveTests`, `loadAttempts`, `loadContinue`, all types) and `learning-engine` calls stay wired exactly as they are. No new server functions, no schema changes, no new lib logic.

## Design language — "Exam Focus"

- Palette (added to `src/styles.css` as tokens, no hardcoded hex in components): ink `#0f172a`, surface `#1e293b`, muted `#334155`, accent `#4f46e5`, success `#059669`, warning `#d97706`, danger `#dc2626`, paper `#f8fafc`.
- Type: existing `font-heading` for display, tabular-nums for timers/scores/palette digits.
- Motion: 150–250ms ease-out; no page bounce. Palette cells `scale-[0.97]` on active; question transitions cross-fade 180ms; submit flow uses staged fade+scale.
- Radii: 12/16/24. Elevation via subtle inset borders + soft shadow-lg, not gradient chrome.
- Retire the violet/fuchsia hero gradient in favor of a single slate hero with an indigo accent line and matte texture.

## Surface 1 — Dashboard

```text
┌─ Hero: greeting · streak · Continue CTA · New Test ─┐
├─ Readiness ring (SVG) │ Weekly velocity sparkline    │
├─ 4 stat tiles (accuracy, time, attempts, avg pace)   │
├─ Focus panel: weak subjects with "Drill now" chips   │
├─ Recent tests list  │  Recent scores with delta      │
└─ Upcoming schedule row                                ┘
```

- Replace the current gradient card with a readiness **SVG ring** (uses existing `readiness` value).
- Weak-subject rows gain a `Drill now` chip that jumps to Creator prefilled with that subject (uses existing `onCreate` + a new `initialSubject` prop threaded into `Creator`).
- All numeric tiles use `tabular-nums`, delta arrows for recent scores.

## Surface 2 — Library

- Two-pane: left folder rail (collapsible on mobile → sheet), right test grid.
- Test card: title, exam badge, question count, duration, mode chip, last-attempt score bar, primary `Start` + overflow menu (pin/archive/duplicate/delete — all existing handlers).
- Sticky filter bar: search, exam, mode, difficulty, sort. Empty and zero-result states illustrated.

## Surface 3 — Creator

- 3-step wizard (Source → Blueprint → Review) with progress rail; each step is a section inside one page (no route change). Existing single-form fields regrouped; all `generateMockTest` inputs preserved.
- Source picker uses a 3-col grid of icon tiles (existing `SOURCE_OPTIONS`).
- Review step shows a summary card + `Generate` primary; loading state has skeleton question preview.

## Surface 4 — Runner (the centerpiece)

```text
┌─ Sticky header: back · title · timer (tabular) · dark · fullscreen · submit ─┐
├─ Section tabs (if multi-section) ────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────── Question card ─────────────┐   ┌──── Palette rail ────┐        │
│  │  Q 12 of 60  · Physics · 2 marks      │   │  Legend chips         │        │
│  │  Prompt (prose)                       │   │  Grid: numbered cells │        │
│  │  Options A/B/C/D (radio-cards)        │   │   • answered          │        │
│  │  Numeric input / text as needed       │   │   • marked            │        │
│  │  Confidence: Low · Med · High         │   │   • visited-empty     │        │
│  │  Note (collapsible)                   │   │   • current           │        │
│  └───────────────────────────────────────┘   │  Filter dropdown      │        │
│                                              │  "Jump to first blank" │        │
│  ┌──── Action bar (sticky bottom) ────┐      └───────────────────────┘        │
│  │ ← Prev  |  Clear  |  Mark & Next  |  Save & Next  →                       │
└──────────────────────────────────────────────────────────────────────────────┘
```

- Mobile: palette collapses into a bottom sheet triggered by a floating "Palette" pill; action bar becomes full-width sticky.
- Timer: monospace, turns amber < 10 min, red pulsing < 2 min. Auto-submit path unchanged.
- Confidence + per-question note are stored in-memory on the attempt's existing `answers[qId]` object via two additive fields (`confidence?: "low"|"med"|"high"`, `note?: string`). Backwards-compatible; scoring ignores them.
- Palette legend, filter, and "jump to first unanswered" wired to existing `currentIndex` state.
- Keyboard: `1–4` picks option, `n`/`p` next/prev, `m` mark, `f` flag, `s` submit-modal. `?` opens a shortcut sheet.
- Accessibility: radio-cards use real `<input type="radio">`; palette cells are `<button aria-label="Question N, answered">`; focus rings on every control; palette scroll region has `role="listbox"`.

## Surface 5 — Submit transition

- Existing `onSubmit` runs synchronously. Wrap it in a 3-beat overlay: `Submitting…` (spinner) → `Analyzing…` (question tiles animate in) → `Preparing feedback…` — then routes to Results. Purely visual (400ms + 600ms + 400ms) around the synchronous `scoreAttempt` call; no async change.

## Surface 6 — Results

```text
┌─ Header: test title · date · badge (Pass/Practice) ┐
├─ Score hero:  ring % · marks x/y · percentile stub  │
├─ Chips: Retry · Recovery Plan · Share · Review Qs   │
├─ Section performance bars                           │
├─ Topic heatmap grid                                 │
├─ Time analytics: avg/question, fastest, slowest     │
├─ Question review list (correct/incorrect/skipped)   │
└─ Raman coach card (uses existing recovery hook)     ┘
```

- Uses the existing `scored` attempt object; no new computations beyond derived groupings already inferable from `test.questions` + `attempt.answers`.

## Files touched

- `src/routes/_authenticated/ai.mock-tests.tsx` — full rewrite of `Dashboard`, `Library`, `Creator`, `Runner`, `Results` presentational bodies. State machine (`view`, `activeTest`, `activeAttempt`) and every handler passed to children unchanged.
- `src/components/mock-tests/attempt-runner.tsx` — internal Runner used by the route; refactored layout, extract `QuestionCard`, `PaletteRail`, `ActionBar`, `SubmitOverlay`.
- `src/components/mock-tests/results-view.tsx` — new layout, same props.
- `src/components/mock-tests/intelligence-view.tsx` — visual pass only; same props & handlers.
- `src/styles.css` — add exam-focus tokens + `@utility tabular` helper. No Tailwind config edits.

## Non-goals (explicit)

- No changes to `src/lib/mock-tests.ts`, `learning-engine.ts`, storage keys, attempt shape (aside from optional `confidence`/`note` fields that older code ignores), or Raman prompts.
- No new dependencies, no new routes, no auth changes.
- Not touching other AI surfaces (Tutor, Doubt Solver, PDF, Mentor, Nova, Flashcards).

## Verification

1. `bun run build` clean.
2. Playwright: sign in via injected session → open `/ai/mock-tests` → create a topic-based 5-question test → run through, mark two, submit → screenshot each surface (dashboard, creator step 3, runner desktop, runner mobile @375, submit overlay, results). View screenshots to confirm visual quality and that all previous actions still work.
3. Confirm `loadContinue`/resume still restores mid-attempt after a reload (localStorage read).

Approve and I will implement in one pass.