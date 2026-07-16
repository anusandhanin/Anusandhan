# Anusandhan RC2 — Learning Intelligence, Validation & Release Excellence

RC2 is proof-oriented. It does **not** introduce new product surfaces;
instead it unifies the RC1 primitives (LIE, LEF, Persona, Journeys,
Revision, Mistakes-to-Assets, Recommendations, Platform Analytics) into
one evidence-forward intelligence layer and adds a release governance
toolkit.

Everything is additive. No existing route, schema, or API is changed.

## New surface (`src/lib/rc2/`)

| Module | Purpose |
|---|---|
| `learning-intelligence-facade` | Unified Learning Health (retention, focus, consistency, mastery velocity, readiness) with rationale + confidence. |
| `effectiveness-metrics` | Learner-friendly retention curves, accuracy trend, calibration, guess rate, recovery rate. |
| `mistake-intelligence` | Deterministic classifier for mistake events into 7 classes with per-mistake rationale and trend aggregation. |
| `recommendation-engine` | Evidence-first recommendations — each carries `{ evidence[], rationale[], confidence }`. |
| `adaptive-plan` | Time-boxed daily plan derived from recommendations + energy level; explains itself. |
| `prediction` | Readiness, mock-score range, retention decay half-life — always with uncertainty bands. |
| `release-audit` | Declarative module scorecard + release report across 17 quality categories. |

## Phase → module mapping

| RC2 Phase | Backing module(s) |
|---|---|
| 1  Learning Intelligence Engine | existing `learning-intelligence/` + `rc2/learning-intelligence-facade` |
| 2  Effectiveness Metrics | `rc2/effectiveness-metrics` + `learning-effectiveness/` |
| 3  Adaptive Study Planning | `rc2/adaptive-plan` + `daily-mission/` |
| 4  Intelligent Exam Coach | `raman-experience/` + `rc2/recommendation-engine` |
| 5  Concept-Level Intelligence | `learning-intelligence/learning-profile` + `concept_memory` table |
| 6  Journey Optimization | `learning-journeys/adaptation` (already RC1) |
| 7  Recommendation Engine | `rc2/recommendation-engine` |
| 8  Prediction Models | `rc2/prediction` |
| 9  Mistake Intelligence | `rc2/mistake-intelligence` + `mistakes-to-assets` |
| 10 Personalized Revision | `revision/` engine (RC1) |
| 11 Learning Analytics 2.0 | `rc2/learning-intelligence-facade` powering dashboards |
| 12 Beta Research | `beta/` + `platform-analytics/` |
| 13 Experiments | `learning-effectiveness/experiments` |
| 14 Release Audit | `rc2/release-audit` |
| 15 Reliability | existing error boundaries, `deployment/smoke/` |
| 16 Performance Budgets | `devtools/performance-checks` |
| 17 Accessibility | `docs/design-system` + `skill/accessibility` |
| 18 Developer Experience | `devtools/` |
| 19 Release Governance | `docs/rc1-release-checklist` + `rc2/release-audit` |
| 20 Continuous Improvement | `beta-instrumentation` + `learning-effectiveness/dashboard` |

## Integration pattern

```ts
import {
  computeLearningHealth,
  buildAdaptivePlan,
  buildRecommendations,
  predictExamReadiness,
  classifyMany,
  generateReleaseReport,
} from "@/lib/rc2";
```

Every returned object exposes `rationale` + `confidence`, so UI can
render explanations verbatim — no unexplained numbers.

## Guardrails

- No new database tables, no schema migrations.
- No writes: RC2 modules read the existing engines and derive views.
- All predictions carry uncertainty; UIs must render ranges, not points.
- Every recommendation surfaces the signals that produced it.
