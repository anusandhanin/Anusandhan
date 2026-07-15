# Learning Graph

Additive intelligence layer that unifies every learning surface (Quiz,
Flashcards, Reader, PYQs, Mock, Revision, Mission, Test Studio) into a
single concept-scoped projection.

## Why

Each surface already integrates with the Session OS via `LearningLauncher`
+ an adapter → `LearningItem[]`. The graph is the shared memory *between*
sessions: one wrong answer in Quiz can promote a Flashcard, weight a
Reader paragraph, and reshape tomorrow's Mission — without any surface
knowing about any other surface.

## Architecture

```
┌────────────┐    publish     ┌──────────────┐   subscribe   ┌───────────────┐
│  Feature   │ ─────────────► │ Learning Bus │ ────────────► │ Learning Graph│
│ (Quiz etc) │                └──────────────┘               │ (projection)  │
└────────────┘                                               └───────────────┘
       │                                                             │
       │   reads via useLearningGraph / recommend / relatedConcepts  │
       └─────────────────────────────────────────────────────────────┘
```

- Features never talk to each other.
- The graph never owns UI, never persists, never mutates features.
- The bus (`src/lib/session/learning-bus.ts`) is the only channel.

## Concept identity

The concept id is the shared language. Every `LearningItem` already
carries `conceptId`; every `SessionAnswer` already carries `conceptKey`.
The graph reuses those — never introduce a new id space.

## Data flow

1. A session records answers → `SessionController.complete()` publishes
   `session_completed` with `{ surface, answers }`.
2. Graph subscribes, calls `recordAnswer(surface, answer)` per row, and
   links co-occurring concepts via `linkConcepts()`.
3. `subscribeGraph()` notifies React consumers.
4. `recommend()` produces cross-feature next actions.

## Public API

```ts
import {
  recordAnswer, recordRetention, indexItems, linkConcepts,
  getSnapshot, getConcept, relatedConcepts, subscribeGraph,
  recommend,
} from "@/lib/learning-graph";

import { useLearningGraph, useGraphRecommendations, useRelatedConcepts }
  from "@/lib/learning-graph/use-learning-graph";
```

## Integration guide

To plug a new surface in:

1. Emit `LearningItem[]` through your adapter (already required for
   `LearningLauncher`).
2. Call `indexItems(surface, items)` when a session starts (optional —
   improves co-occurrence edges before answers arrive).
3. Nothing else. `session_completed` from `SessionController` feeds the
   graph automatically.

## Extension points

- **Reader intelligence**: read `getConcept(topic)?.strength` to decide
  whether to surface a paragraph badge.
- **Flashcard priority**: sort due cards by
  `getConcept(card.concept_id)?.strength === "weak"`.
- **Quiz difficulty**: pick harder items when
  `strength >= "strong"`.
- **Daily Mission**: call `recommend(5)` and map recommendations to
  concrete session launches.
- **Concept Journey**: filter timeline events by `conceptId` to render
  the full arc (Read → Checkpoint → Quiz → Flashcards → Mastered).

## Event lifecycle

| Event                   | Publisher              | Graph reaction                          |
| ----------------------- | ---------------------- | --------------------------------------- |
| `session_completed`     | `SessionController`    | Ingest answers, link concepts           |
| `concept_mastered`      | Any surface            | Force strength = mastered               |
| `weak_concept_detected` | Graph itself (out)     | UI badges, revision scheduler           |

## Performance

- O(1) update per answer.
- Concept projection is memoized per snapshot tick.
- No graph-wide recomputation on writes.
- `useLearningGraph` re-renders only on `notify()`.

## Non-goals

- Not a persistence layer. Use existing analytics tables for durable state.
- Not a UI. Graph visualisations live in `src/components/learning/*`.
- Not a rules engine. Cross-feature policies live in each feature.
