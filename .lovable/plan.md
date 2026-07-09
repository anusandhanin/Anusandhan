# Raman Mentor — Implementation Plan

Raman Mentor is a large system (19 services in the spec). To keep every slice additive, typechecked, and shippable, we build it as **6 slices** under a new `src/lib/raman-mentor/` namespace that composes existing engines rather than duplicating them.

## Reuse (never duplicate)

| Concern | Existing source |
|---|---|
| Learning signals, profile, priorities, insights, strategy | `src/lib/learning-intelligence/` |
| Daily plan generation | `src/lib/daily-mission/` (planner, optimizer, analytics) |
| Session orchestration + adaptation | `src/lib/study-session/` |
| Unified AI interface, intent routing, capability invocation | `src/lib/raman-experience/` |
| Weak-topic mastery / KG gaps | `src/lib/knowledge-graph/`, `spaced-repetition/`, `revision/` |
| Practice / mock signals | `src/lib/practice/`, `mock-blueprints/` |
| Event bus | existing `eventBus` used by all above |

Raman Mentor is a **thin composition + persistence + UI layer** on top. It never re-implements mastery, scheduling, or planning.

## Slices

### Slice M1 — Mentor Core + Dashboard (this slice)
Files added under `src/lib/raman-mentor/`:
- `mentor-events.ts` — 8 event constants (`ProfileUpdated`, `PlanGenerated`, `WeakTopicDetected`, `BurnoutDetected`, `MotivationSent`, `ReadinessUpdated`, `InterventionTriggered`, `WeeklyReviewReady`), typed `publishMentorEvent`.
- `mentor-profile.ts` — `MentorProfile` type composing `LearningProfile` + coaching preferences (learning style, focus duration, preferred hours, motivation tone). Pure `buildMentorProfile(signals, prefs)`.
- `mentor-planner.ts` — `generateDailyMission(profile, ctx)` delegates to `daily-mission/planner`, then applies mentor allocations (weak/revision/new/practice/mock %).
- `mentor-dashboard.ts` — `buildDashboard(userId)` aggregates: today's mission, streak, readiness, weak topics, recent improvements, motivation message, next milestone, momentum, burnout indicator. Reads via injected adapters — no direct KG writes.
- `mentor-state.ts` — in-memory store + `ingest`, `getProfile`, `getDashboard`, `_resetForTests`.
- `index.ts` — barrel.

Route added: `src/routes/_authenticated/raman.mentor-dashboard.tsx` (leaves existing `raman.mentor.tsx` untouched; we link into it later). Renders the dashboard sections as read-only cards using existing shadcn primitives + design tokens.

### Slice M2 — Weak Topic Intelligence + Intervention
- `weak-topic-engine.ts` — reads mastery from `spaced-repetition` + KG, computes `PriorityScore` (severity, weightage, dependency impact, urgency, confidence gap).
- `intervention-engine.ts` — maps a weak topic to recommended actions (notes / tutor / flashcards / mind maps / practice / PYQ / mini-mock / revision) via `raman-experience` capabilities. Publishes `InterventionTriggered`.
- Dashboard panel: ranked weak-topic list with "Why this?" explainability.

### Slice M3 — Weekly + Monthly Review
- `weekly-review.ts`, `monthly-review.ts` — pure aggregators over `learning-signals` history windows. Emit `WeeklyReviewReady` / `MonthlyReviewReady`.
- Route: `raman.mentor-review.tsx` with weekly and monthly tabs (charts via existing recharts).

### Slice M4 — Motivation + Burnout + Accountability
- `motivation-engine.ts` — deterministic tone selector + milestone celebrations (first chapter, 7/30/90-day streak, 100 flashcards, first mock).
- `burnout-detector.ts` — signals: reduced hours, skipped sessions, declining accuracy, late-night studying, long inactivity. Emits `BurnoutDetected` with recovery plan.
- `accountability.ts` — tracks missed vs completed goals, generates recovery plans.

### Slice M5 — Readiness Prediction + Explainability
- `readiness-engine.ts` — projects marks / percentile / cutoff probability from mock scores, practice accuracy, revision consistency, KG coverage, time remaining. Always returns `{score, confidence, inputs, assumptions}`.
- `explainability.ts` — wraps every recommendation with `{why, evidence, expectedGain, urgency, confidence}`.

### Slice M6 — Persistence + Calendar + Notifications
- DB adapter (new migration): `raman_mentor_profiles`, `raman_mentor_plans`, `raman_mentor_reviews`, `raman_mentor_interventions` (with GRANTs + RLS scoped to `auth.uid()`).
- `mentor-calendar.ts` — unifies sessions / revisions / mocks / deadlines into one feed consumed by existing calendar surface.
- `mentor-notifications.ts` — routes reminders through existing notification pipeline.

## Rules (apply to every slice)
- Additive only. No changes to existing engines, routes, or KG writes.
- Typecheck must stay clean.
- Everything publishes events via existing `eventBus`.
- All AI calls go through `raman-experience` — no direct AI Orchestrator calls.
- No duplication of mastery, scheduling, planning, or intent-routing logic.
- Dashboard uses design tokens; no hardcoded colors.

## Deliverable for Slice M1 (this turn, on approval)
1. 6 new files under `src/lib/raman-mentor/`
2. 1 new route `src/routes/_authenticated/raman.mentor-dashboard.tsx`
3. Typecheck clean
4. Summary of files, events, and remaining work for M2

Approve to proceed with **Slice M1** only, or tell me to reorder / merge slices.
