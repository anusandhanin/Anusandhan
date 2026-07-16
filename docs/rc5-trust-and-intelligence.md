# RC5 — Trust, Grounding & Learning Intelligence

Additive layer on top of RC1–RC4. All modules are pure, deterministic,
and localStorage-backed where state is needed — no schema changes.

## Modules (`src/lib/rc5/`)

- `types.ts` — shared `Recommendation`, `Evidence`, `Confidence`, and
  `LearningHealthBreakdown` shapes.
- `recommendation-engine.ts` — single `generateRecommendations()` used
  by every surface so advice cannot conflict.
- `grounding.ts` — `buildGroundedAnswer()`, evidence classification,
  guardrails (contradiction / duplication / fake-precision).
- `learning-health.ts` — `computeLearningHealth()` returns a component
  breakdown with reasons and one actionable improvement each.
- `memory-timeline.ts` — visible, editable memory log.
- `feedback.ts` — `recordFeedback()` / `applyFeedback()` learn from
  the student's verdicts.
- `personalization.ts` — style / length / tone knobs plus a shared
  prompt fragment every AI call can prepend.
- `weekly-review.ts` — mentor-tone weekly summary composer.
- `readiness-audit.ts` — deterministic self-check for CI/release.

## Usage sketch

```ts
import {
  generateRecommendations, applyFeedback, getFeedback,
  buildGroundedAnswer, computeLearningHealth,
  personalizationPromptFragment, composeWeeklyReview, auditReadiness,
} from "@/lib/rc5";

const base = generateRecommendations(inputs);
const recs = applyFeedback(base, getFeedback());

const answer = buildGroundedAnswer(text, sources);
const health = computeLearningHealth(signals);
const preamble = personalizationPromptFragment();
const report = auditReadiness(inputs); // report.ok must be true before release
```
