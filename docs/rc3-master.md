# Anusandhan RC3 — The Learning Companion

RC3 is trust-oriented. It composes RC1 primitives and the RC2 intelligence
layer into a single, evidence-forward "companion" surface. Nothing here
changes existing routes, schemas, APIs, or authentication.

## New surface (`src/lib/rc3/`)

| Module | Purpose |
|---|---|
| `content-lifecycle` | Deterministic status machine (`draft → review → approved → published → deprecated → archived`), surfacing gate, QA rules for duplicates / staleness / weak items. |
| `grounded-answer` | Canonical Raman response envelope: direct answer → explanation → evidence → related concepts → next step, with calibrated uncertainty and hedging. |
| `why-explainer` | Structured "Why?" rationale renderer for any recommendation. Guarantees explainability across surfaces. |
| `feedback-loop` | Pluggable learner-feedback recorder (`helpful` / `not-helpful` / `incorrect` / `confusing` / …) with summary aggregations. |
| `ai-quality` | In-process AI quality telemetry (latency, grounding rate, hedge rate, formatting, hallucination score) for the production dashboard. |
| `coach` | Daily / weekly / monthly coaching notes anchored in RC2 Learning Health + readiness prediction. |
| `release-governance` | Machine-checkable release checklist producing a gating `ready` verdict. |

## Pillar → module mapping

| RC3 Pillar | Module(s) |
|---|---|
| 1 Content Platform | `content-lifecycle` (+ existing `content-pipeline` / `content-ops`) |
| 2 AI Trust & Grounding | `grounded-answer` (+ existing `grounding` / `reader-grounding`) |
| 3 Continuous Learning Memory | existing `learning-persona` (RC1) |
| 4 Personal Coach | `coach` |
| 5 Explainable Recommendations | `why-explainer` (+ RC2 `recommendation-engine`) |
| 6 Intelligent Study Planning | RC2 `adaptive-plan` |
| 7 Content QA | `content-lifecycle.runContentQA` |
| 8 Question Intelligence | existing `pyq-intelligence-agent` + `content-lifecycle` metadata |
| 9 Mistake Recovery | RC2 `mistake-intelligence` + existing `mistakes-to-assets` |
| 10 Revision Intelligence | existing `revision/` engine |
| 11 Effectiveness Dashboard | RC2 `learning-intelligence-facade` + `effectiveness-metrics` |
| 12 Production AI Quality | `ai-quality` |
| 13 Human Feedback | `feedback-loop` |
| 14 Beta Research | existing `beta/` + `platform-analytics/` |
| 15 Experiments | existing `learning-effectiveness/experiments` |
| 16 Reliability & Ops | existing `deployment/smoke/` + `agent-runtime/` |
| 17 Performance Excellence | existing `devtools/performance-checks` |
| 18 Security & Privacy | Supabase RLS + `auth-middleware` (unchanged) |
| 19 Accessibility | `docs/design-system` |
| 20 Developer Platform | existing `devtools/` |
| 21 Release Governance | `release-governance` (+ RC2 `release-audit`) |
| 22 Continuous Improvement | `feedback-loop.summarize` + `ai-quality.aiQualitySnapshot` |
| 23 Success Metrics | RC2 metrics + `feedback-loop` |

## Integration pattern

```ts
import {
  transition, isSurfaceable, runContentQA,
  buildGroundedAnswer, formatGroundedAnswer,
  explainWhy, renderWhy,
  recordFeedback, summarize, listFeedback,
  recordAIQuality, aiQualitySnapshot,
  coachFor,
  releaseReadiness,
} from "@/lib/rc3";
```

Every returned object either exposes a `rationale`, calibrated `uncertainty`,
or a structured explanation — so no UI ever renders unexplained numbers.

## Guardrails

- Additive only: no schema changes, no route changes, no writes to
  existing engines' state.
- Content never surfaces to a learner unless `isSurfaceable(meta) === true`
  or the UI explicitly shows `surfacingWarnings(meta)`.
- Grounded answers hedge automatically when evidence is thin.
- Feedback storage is pluggable; production wiring uses `user_kv_store`
  or a dedicated table without touching call sites.
- Release governance is machine-checked; no release ships with a `failed`
  or `missing` required gate.
