# Mock Tests as a First-Class Workspace

Single coordinated implementation, phased internally. All phases land in one pass unless blocked.

## Architecture

One shared engine at `/ai/mock-tests` (existing). Add a thin orchestration layer that decides launch context and resume state — no new engines, no duplicate routes.

```text
src/lib/mock-tests/
  orchestrator.ts   ← new: pickLaunchContext(), buildLaunchUrl(), getResumeState()
  types.ts          ← new: MockContext = { scope: "chapter"|"subject"|"exam"|"resume", ids, label }
src/components/mock-tests/
  mock-tests-hero-card.tsx   ← new: shared hero (variant: classroom | exam-hub)
  resume-strip.tsx           ← new: rich resume metadata row
```

Existing routes stay: `/ai/mock-tests` (engine), `/exam-studio`, `/studio`. Launch URLs carry `?ctx=` search params consumed by the engine's existing loader (no engine changes beyond reading these params).

## Phase 1 — Context-aware routing

- `src/lib/mock-tests/orchestrator.ts`:
  - `pickLaunchContext({ from, chapterId?, subjectId?, examId?, activeAttempt? })` → returns a `MockContext`.
  - `buildLaunchUrl(ctx)` → `/ai/mock-tests?ctx=chapter&chapterId=…` etc.
  - `getResumeState(userId)` → reads existing `loadContinue()` / `loadAttempts()` from `src/lib/mock-tests` storage.
- Update `ContinueMockTest`, Classroom launcher, Exam Hub launcher, and every existing "Mock Tests" link to call `buildLaunchUrl(pickLaunchContext(...))` instead of hard-coding `/ai/mock-tests`.
- Engine reads `ctx` search params in its existing loader and passes them to the current generator; no engine rewrite.

## Phase 2 — Smart Resume

- Extend `ContinueMockTest` (already created) to render:
  Exam/Subject · Chapter · Progress % · Remaining Q · Remaining time · Last opened.
- Extract row into `resume-strip.tsx` so both hero cards and Home reuse it.
- Resume click → `buildLaunchUrl({ scope: "resume", attemptId })`; engine already restores timer/answers/position from its attempt store (verify, patch loader only if it drops state).

## Phase 3 — Classroom Hero Card

- New `MockTestsHeroCard variant="classroom"` with: Resume · Create Test · AI Generate · Recent Score · Best Score · Accuracy · Attempts · Weak Topics.
- Data sources: existing `loadAttempts()`, existing performance snapshot RPC, existing weak-topics RPC. No new analytics.
- Mount in `classroom/study-features-grid.tsx` alongside Notes/Quiz/Flashcards using the same `AppCard` primitive.

## Phase 4 — Exam Hub Hero Card

- Same component, `variant="exam-hub"`: Resume · Full-Length · Sectional · PYQ Pattern · Adaptive · Timed/Untimed · Recent Performance · Readiness contribution.
- Each action calls `buildLaunchUrl` with the matching `mode`.
- Mount at the top of `exam-hub/workspace-shell.tsx` dashboard region.

## Phase 5 — Integration (wiring only, no new pipelines)

- Daily Mission: append a `mock_tests` mission type consumed by existing mission renderer.
- Learning Journey: emit the existing `learning_events` row on mock completion (engine already writes attempts — add one event insert in the completion hook).
- Readiness Score / Performance Analytics / Raman / Student Profile: these already ingest `mock_attempts`; verify and add missing includes only where the query filters them out. No parallel calculations.

## Non-goals

- No new engine, generator, or scoring code.
- No changes to attempt schema, RLS, or route tree beyond search params.
- No visual redesign of Classroom/Exam Hub — only inserting the hero card in existing grid slots.

## Files touched (estimate)

New: 4 (`orchestrator.ts`, `types.ts`, `mock-tests-hero-card.tsx`, `resume-strip.tsx`).
Edited: ~8 (Classroom grid, Exam Hub shell, `ContinueMockTest`, engine loader, mission renderer, completion hook, dashboard cards, any existing hard-coded `/ai/mock-tests` links).

## Success check

- All Mock Tests entry points route through `buildLaunchUrl`.
- Resume restores timer + answers + position.
- Classroom + Exam Hub show the hero card with the specified fields.
- No new routes; existing history, attempts, and AI generation untouched.
