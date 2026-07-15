# RC1 Instrumentation

Prefer a **small set of meaningful events** over exhaustive telemetry.
Every event below exists to answer one of the five beta questions.

## The five questions

1. Where do students stop?
2. Which recommendation types are accepted most?
3. How often are sessions resumed?
4. Which learning journeys are most common?
5. Which concepts are most frequently abandoned?

## Canonical event set (14 events)

All events live under the `learning.*` namespace and share a common
envelope: `{ ts, userId, sessionId?, conceptId?, surface }`.

| Event                       | Fires when                                                    | Answers |
| --------------------------- | ------------------------------------------------------------- | ------- |
| `learning.session_started`  | `SessionController` transitions to `active`                   | 1, 4    |
| `learning.session_completed`| session reaches natural end                                   | 4       |
| `learning.session_abandoned`| session unmounts without completion                           | 1, 5    |
| `learning.session_resumed`  | student re-enters a session with saved state                  | 3       |
| `learning.recommendation_shown` | `SmartNextActions` / `WorkspaceHero` renders a rec        | 2       |
| `learning.recommendation_clicked` | student clicks the rec's Start CTA                      | 2       |
| `learning.surface_opened`   | any of the 7 top-level surfaces enters view                   | 1, 4    |
| `learning.concept_viewed`   | `ConceptCard` renders for a concept                           | 5       |
| `learning.concept_practiced`| any surface fires a learning event tied to a concept          | 4, 5    |
| `learning.concept_abandoned`| student leaves a concept mid-practice                         | 5       |
| `learning.checkpoint_shown` | Reader checkpoint chip renders                                | 4       |
| `learning.checkpoint_taken` | student engages a Reader checkpoint                           | 4       |
| `learning.raman_message_shown` | Raman surface renders a message                            | 2       |
| `learning.error_boundary_caught` | any route error boundary catches                         | 1       |

That's it. Do not add a 15th event without deleting one first.

## Event envelope

```ts
type LearningEvent = {
  name: string;                       // learning.session_started etc.
  ts: number;                         // Date.now()
  userId: string;
  sessionId?: string;
  conceptId?: string;
  surface: LearningSurface | "unknown";
  meta?: Record<string, string | number | boolean>;
};
```

`meta` is intentionally shallow — one level of primitives, capped at
8 keys. If a field feels important enough to nest, it belongs in the
event envelope, not `meta`.

## Where to emit

- Session events: `src/lib/session/session-controller.ts` on state
  transitions.
- Recommendation events: inside `SmartNextActions` and
  `WorkspaceHero` render/click handlers.
- Concept events: inside `ConceptCard` and per-surface adapters
  (`src/lib/session/adapters/*`).
- Surface events: in each of the 7 top-level route components.
- Error events: in the router `defaultErrorComponent`.

## What NOT to instrument

- Page views (already implied by `learning.surface_opened`).
- Hover / focus / scroll telemetry.
- Individual button clicks outside the events above.
- Anything client-side that duplicates a server-side event.

## Storage

Reuse the existing `learning_events` table via
`recordLearningEvent()`. Do NOT add a second telemetry table. Do NOT
send events to a third-party analytics vendor during RC1.

## PII

The envelope has no PII beyond `userId`. Do not put note titles,
message bodies, or free-text into `meta`. If a field looks personal,
hash it or drop it.
