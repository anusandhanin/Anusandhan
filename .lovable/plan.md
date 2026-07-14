# P23.Y — Mock Tests as a Platform Capability

Refactor orchestration only. No UI redesign, no engine rewrite, no duplicates.

## Architecture

```text
src/lib/mock-tests/
  launch-contract.ts    ← NEW: MockLaunchPayload (source/mode/context/metadata)
  launch-bus.ts         ← NEW: in-memory payload handoff (sessionStorage backed)
  orchestrator.ts       ← EXTEND: pickLaunchContext returns MockLaunchPayload;
                          buildLaunchUrl always returns "/ai/mock-tests" (no query)
  recommendations.ts    ← NEW: pure fns reading existing analytics
  learning-events.ts    ← NEW: emit "mock_started|resumed|completed|..." via existing bus
  search-intents.ts     ← NEW: pattern matcher → MockLaunchPayload
```

The URL stays `/ai/mock-tests`. Callers `launchMockTest(payload)` — it writes to
`launch-bus`, then navigates. The engine route reads from the bus on mount
(fallback to legacy `?ctx=` for one release for back-compat with existing links).

## Phase 1 — Stable routing + launch contract
- `MockLaunchPayload = { source, mode, context, metadata }`.
- `launchMockTest(payload)` (helper hook `useLaunchMockTest`) stores payload
  in `sessionStorage` under a single key + calls `navigate({ to: "/ai/mock-tests" })`.
- Engine loader reads bus, then falls back to search params.
- Update ResumeStrip, MockTestsHeroCard, ContinueMockTest, and remaining
  hard-coded links to use `launchMockTest`. Remove `?ctx=` from URLs.

## Phase 2 — Adaptive Hero Card
- One component, driven by `variant` + resolved payload. Add action sets:
  classroom (Resume/Generate/Weak Area/Revision/AI), exam-hub (Full/Sectional/
  Adaptive/PYQ/Timed/Untimed), home (Continue/Today's/Resume), profile
  (lifetime stats only).
- Actions all call `launchMockTest` with the right `mode`/`metadata`.
- Data pulled from existing `loadAttempts()` — no new pipelines.

## Phase 3 — Learning events
- `emitMockLearningEvent(kind, payload)` inserts into existing
  `learning_events` writer used elsewhere. Hook in engine completion + resume.
- Add `mock_tests` filter tag consumed by Learning Journey (single line in
  its filter list).

## Phase 4 — Raman + Recommendations + Search
- `recommendations.ts`: pure functions `recommendMocks(context)` returning
  `MockLaunchPayload[]` — reads existing weak topics, readiness, retention.
- Register Mock recommendations in Raman's existing `proactiveRecommendations`
  slot in `src/lib/raman-experience/experience-recommendations.ts`.
- `search-intents.ts`: regex/keyword matcher; wire into existing global
  search command palette result provider.

## Phase 5 — Learning Loop (post-submission)
- New `PostAttemptActions` presentational block rendered by the engine's
  existing completion screen (no new route). Buttons call existing Notes/
  Flashcards/Quiz creators with the attempt id, plus "Retry Incorrect" and
  "Ask Raman" (dispatches `ramanAsk` with attempt context).

## Non-goals
- No changes to attempt schema, RLS, scoring, or generator.
- No new routes. No duplicate analytics.
- No visual redesign — cards keep current look; only action lists adapt.

## Files (estimate)
- New: `launch-contract.ts`, `launch-bus.ts`, `recommendations.ts`,
  `learning-events.ts`, `search-intents.ts`, `post-attempt-actions.tsx`.
- Edited: `orchestrator.ts`, `mock-tests-hero-card.tsx`, `resume-strip.tsx`,
  `continue-mock-test.tsx`, `ai.mock-tests.tsx` (engine loader), Raman
  `experience-recommendations.ts`, global search provider, Learning Journey
  filter list.

## Success check
- Every entry point calls `launchMockTest(payload)`; URL is bare `/ai/mock-tests`.
- Hero Card renders correct actions per variant from one component.
- Raman surfaces mock recommendations; global search resolves mock intents.
- Completion screen offers Review/Notes/Flashcards/Retry/Ask Raman.
- Learning Journey lists mock events with a filter.
- No new routes, no duplicated analytics.
