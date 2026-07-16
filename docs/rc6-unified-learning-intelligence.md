# RC6 — Unified Learning Intelligence

RC6 is the final architecture phase. It doesn't add new features; it makes
every existing feature part of ONE coherent system.

## Modules (`src/lib/rc6/*`)

| Module | Purpose |
| --- | --- |
| `graph.ts` | Single learning graph (nodes: exam/subject/chapter/concept/formula/PYQ/mock/flashcard/note/upload/conversation/weak_area/goal; edges: teaches/revises/appears_in/misunderstood_by/improves/generated_from). |
| `mastery.ts` | One mastery score for a concept, derived from reading, quiz, flashcard, PYQ, mock, revision recency, confidence and spaced repetition health. |
| `readiness.ts` | Per-topic readiness band (`ready` / `nearly-ready` / `needs-revision` / `high-risk`) with reasons. |
| `session.ts` | Unified study session recording the full journey (Read → Ask Raman → Notes → Flashcards → Quiz → PYQs → Mistakes). |
| `timeline.ts` | Learning journey timeline merging heterogenous events. |
| `continue.ts` | Universal "Continue" — one interpretation everywhere. |
| `cross-feature.ts` | In-process bus so a flashcard review can refresh mastery, a mock mistake can create a revision task, etc. |
| `search.ts` | Unified search across chapters, notes, flashcards, quizzes, PYQs, mock questions, Raman conversations, uploads and planner tasks. |
| `background.ts` | Lightweight, non-blocking background jobs (mastery refresh, stale revision detection, duplicate concept merge, missing relationship discovery, recommendation refresh). |
| `telemetry.ts` | Standardised telemetry: AI latency, recommendation CTR, broken flows, background job health. |

## Rules

1. Every surface that shows mastery for a concept MUST derive it via
   `computeUnifiedMastery`.
2. Every "Continue" affordance MUST route through `resolveContinue`.
3. Every cross-feature side effect MUST flow through `emitCrossFeature`.
4. Every graph render MUST read through `buildUnifiedGraph` /
   `conceptSubgraph`.
5. Every mastery/readiness card MUST show its contributions.
6. Background jobs MUST register with `registerBackgroundJob`; nothing
   runs on a hidden interval.

## Adoption

Adoption is incremental. Existing widgets keep working; when a surface is
touched, migrate it to the RC6 facade. Because RC6 is deterministic and
storage-agnostic, migration is a pure wiring change — no data model
changes are required.
