# Anusandhan RC1 — Experience Layer

Additive helpers that give the platform its RC1 personality. Nothing
existing is replaced; every module below is opt-in.

## Modules

| File | Purpose |
| --- | --- |
| `src/lib/experience/living-home.ts` | Time-of-day + seasonal resolver for a Home surface that evolves through the day. Pure function; UI reads `resolveLivingHome({...})`. |
| `src/lib/experience/learning-journey.ts` | Present → Understand → Practice → Revise → Master stage resolver + `recommendNext()`. Modules become invisible, journey visible. |
| `src/lib/experience/recommendations.ts` | Signal-driven recommender. Every recommendation carries a one-line rationale. Filters by time budget. |
| `src/lib/experience/emotional-feedback.ts` | Turns a `CompletionPayload` into an honest, meaningful sentence. |
| `src/components/experience/completion-screen.tsx` | Universal Completion Flow: accomplishment · improvement · one recommended next step. |
| `src/lib/experience/progressive-disclosure.ts` | Novice / regular / advanced / power tier resolver + `canShow(capability)`. Interface grows with the learner. |
| `src/lib/experience/trust-indicators.ts` | "Progress saved", "Focus session recorded", "Last synced" registry + subscriber API. |
| `src/lib/experience/personalization.ts` | Silent profile: preferred hour, session length, favourite subject, pace — inferred, never configured. |
| `src/lib/experience/beta-instrumentation.ts` | Qualitative signals on top of `platform-analytics`. |

## Integration pattern

```ts
// A completion moment (works for any module)
import { CompletionScreen } from "@/components/experience/completion-screen";
import { recommendNext } from "@/lib/experience/learning-journey";
import { trust } from "@/lib/experience/trust-indicators";

trust.saved("just now");
const next = recommendNext({ reading_progress: 1, practice_accuracy: 0.6 });

<CompletionScreen
  payload={{ module: "quiz", accuracy: 0.78, previous_accuracy: 0.64 }}
  facts={[{ label: "questions", value: "12" }, { label: "min", value: "8" }]}
  nextAction={{ label: next.title, rationale: next.rationale, to: "/quizzes" }}
/>
```

## Non-regression posture

- No existing files modified.
- No routes, schemas, RLS, or MCP tools changed.
- All helpers are tree-shakeable and safe to import in server or client code.
