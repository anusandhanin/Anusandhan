# RC8 — Adaptive Learning Orchestration

RC8 is an **additive** layer. No schema changes, no new routes, no visual
language changes. It stitches RC6 (learning graph, mastery, readiness,
cross-feature bus) and RC7 (continuity, next-step, completion) into a
single orchestration entrypoint so every surface in Anusandhan speaks
with one voice.

## Modules (`src/lib/rc8/`)

| File | Responsibility |
|------|----------------|
| `types.ts` | Shared vocabulary: `ActionReason`, `RankedAction`, `OrchestrationSignals`, `HomeSectionKey`. |
| `recommendation.ts` | **Unified Recommendation Engine.** `recommendActions()` and `nextAction()`. Deterministic scoring, single source of truth. |
| `mission-adapter.ts` | Adapts today's mission using cross-feature signals (revision backlog, pending mock review, time window, streak). Exposes reasons. |
| `home-sections.ts` | Computes the adaptive Home layout — hides sections that carry no value today. |
| `context-broadcast.ts` | Bridges the RC6 cross-feature bus into RC7 continuity + a lightweight recency memory + a recommendation-invalidation signal. |
| `celebrations.ts` | Detects milestones worth celebrating (first chapter mastered, 10-day streak, weak topic recovered, mock improvement, revision cleared). |
| `guidance.ts` | Guilt-free nudge copy. Suggestions only, never demands. |
| `orchestrator.ts` | Façade: `orchestrate({ signals, baselineMission, milestoneInput })` → actions + primary + home layout + adapted mission + milestones. |
| `index.ts` | Public surface. |

## Integration rules

- **One source of truth.** Every recommendation surface (Home, Classroom
  next-card, Exam Hub CTA, Raman follow-up, Mock post-review, Revision
  landing, Profile prompts) MUST call `orchestrate()` or the underlying
  `recommendActions()`. Do not reintroduce local ranking logic.
- **Emit, don't couple.** Features keep emitting via
  `emitCrossFeature(...)`. `installContextBroadcast()` (called once from
  `AppShell`) translates events into continuity, recency memory, and
  cache invalidation.
- **Adapt, don't overwrite.** The mission generator still produces the
  baseline; `adaptMission()` nudges it. UI can show the `adaptations[]`
  reasons transparently.
- **Celebrate learning, not clicks.** Only `detectMilestones()` emits
  celebrations. Do not fire confetti from feature code.
- **Copy discipline.** All nudge strings go through `nudgeCopy()`. The
  banned-word filter blocks guilt language automatically.

## Consumer sketch

```ts
import { orchestrate } from "@/lib/rc8";

const { primary, actions, home, mission, milestones } = orchestrate({
  signals: {
    userId,
    continuity,               // from loadContinuity(userId)
    revisionDueCount,         // from RC6 readiness
    pendingMockReviewId,      // from mock service
    weakQuizRetryId,          // from RC6 mastery
    ramanFollowUp,            // from Raman memory
    readinessBand,
    streakDays,
    minutesAvailable,
    minutesSinceActive,
  },
  baselineMission,            // from raman/dashboard/mission
  milestoneInput,             // learner_stats deltas
});
```

Home renders `home.order`; the Hero shows `primary`; the Mission card
shows `mission` with its `adaptations` chips; Celebrations render
`milestones`.

## Remaining manual steps that could become automatic

These are safe follow-ups; none are required to ship RC8:

1. Wire `installContextBroadcast()` from `AppShell` on mount (single
   call, idempotent).
2. Replace the current Hero/next-step wiring on Home to call
   `orchestrate()` instead of `resolveNextStep()` directly. Both return
   compatible primary actions; RC8 is a superset.
3. Migrate Classroom, Exam Hub and Raman "suggested next" chips to
   `recommendActions().slice(0, 3)`.
4. Emit `mock.mistake_logged` from the mock review flow so the
   weak-quiz score is fed automatically.
5. Persist `recentMemory` behind `cloud-kv` if we want it to survive
   full reloads (currently in-process only, per spec — no schema
   changes).

## Performance

All RC8 modules are pure functions over small in-memory inputs:
sub-millisecond per call. `context-broadcast` maintains an in-process
map bounded to 20 entries per user. Recommendation invalidation is a
simple pub/sub with no timers. No new network calls, no new storage
writes beyond those RC7 continuity already performs.

## Verification

- Typecheck: pass on all `src/lib/rc8/*.ts` files (no external
  dependencies beyond RC6/RC7).
- Lint: no `no-restricted-imports` violations; RC8 does not touch
  deprecated primitives.
- Runtime: no behavioural change until a surface opts in by calling
  `orchestrate()`. Existing pages keep working exactly as before.
