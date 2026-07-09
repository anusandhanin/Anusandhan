# Canonical Schemas

`src/lib/schema/` defines the **single official data contracts** for
Anusandhan's platform agents. Every consumer (Dashboard, Raman Tutor/Mentor,
Classroom, Exam Hub, Reports, Mobile App, Parent Mode, Admin, Public APIs)
depends on these schemas — never on the implementation details of the
producing modules.

## Modules

| File | Purpose |
| --- | --- |
| `syllabus-schema.ts` / `-types.ts` / `-utils.ts` | Syllabus knowledge graph (v2.0). |
| `mock.ts` | Mock Architect output. |
| `daily-challenge.ts` | Daily Challenge Engine. |
| `daily-mission.ts` | Daily Mission Engine. |
| `analytics-readiness.ts` | **Analytics & Readiness Agent (v1.0, frozen).** |

---

## Analytics & Readiness Schema (v1.0)

**Frozen public contract.** Producer: `src/lib/analytics-readiness.server.ts`
via `runAnalyticsReadiness()`. Every report is validated against
`AnalyticsReadinessSchema` before being returned.

### Root shape

```
AnalyticsReadiness {
  overall_readiness      OverallReadiness
  subject_scores         SubjectReadiness[]
  topic_status           TopicReadiness[]
  exam_prediction        ExamPrediction
  revision_priority      RevisionPriorityItem[]
  performance_trends     PerformanceTrend
  error_analysis         ErrorAnalysis
  confidence_analysis    ConfidenceAnalysis
  focus_score            FocusScore
  burnout_risk           BurnoutRisk
  next_best_action       NextBestAction
  recommendations        Recommendation[]
  achievements           Achievement[]
  charts                 Chart[]
  download_report        ReportDownload
  meta                   AnalyticsMetadata
}
```

### Metadata

Every report carries:

```
meta: {
  schema_version: "1.0"          // frozen; consumers pin to this
  generated_at: ISODate
  student_snapshot_version?: string
  analytics_version: string      // engine build, safe to change
  confidence: 0..1               // data-driven confidence in the report
  data_window: string            // human-readable window ("30 daily challenges, 5 mocks")
}
```

### Compatibility guarantees

- **Additive only.** New fields must be added as `.optional()`.
- Every object uses `.passthrough()` — unknown fields survive round-trips,
  so producers can enrich outputs without breaking consumers.
- Field removals or type changes require bumping `schema_version` (`"1.0"` →
  `"2.0"`) and a migration note in this file.
- Server function signatures, route paths, and DB shapes are outside the
  schema's contract and are governed by their own release notes.

### Validation rules

Producers MUST call `AnalyticsReadinessSchema.parse(report)` (or the
`validateAnalyticsReadiness` helper) before returning. Consumers MAY revalidate
with `safeParseAnalyticsReadiness` when reading from cache/storage.

### Structural utilities

Exported from `analytics-readiness.ts`, all deterministic and side-effect free:

- `validateAnalyticsReadiness(input)` — strict parse, throws on invalid.
- `safeParseAnalyticsReadiness(input)` — Zod `SafeParseReturnType`.
- `createEmptyAnalyticsReport()` — zeroed baseline for cold-start UIs.
- `mergeAnalyticsReports(base, incoming)` — union arrays by stable key,
  prefer newer scalars. Useful for offline-cache + fresh-fetch composition.
- `isTopicReady(topic)`, `isRevisionCritical(item)` — pure predicates.
- `calculateCoverage(topics)` — normalized coverage percentage.

### Extension guidelines

1. Add the new field as `optional()` on the correct sub-schema.
2. Leave existing fields untouched.
3. If the addition changes semantics of an existing field, bump the schema
   version and note the migration below.
4. Update this README's root-shape section.

### Downstream consumers

Dashboard, Raman Tutor, Raman Mentor, Classroom, Exam Hub, Reports export,
Mobile App, Parent Mode, Admin Analytics, and Public APIs all read
`AnalyticsReadiness` through this schema. Do not import from
`analytics-readiness.server.ts` type-only paths in new consumers — import
types from `@/lib/schema/analytics-readiness` instead.

### Migrations

_None yet._ v1.0 is the initial frozen baseline.

---

## Syllabus Schema (v2.0)

See original guidance below; unchanged.

- Additive-only field policy.
- Every schema is `.passthrough()`.
- `SYLLABUS_SCHEMA_VERSION` gates structural change; migrations live in
  `syllabus-utils.ts` and must be idempotent and preserve unknown fields.
- `validateSyllabus` / `safeParseSyllabus` / `assertValidSyllabus` are the
  boundary entrypoints; never redeclare `Topic`, `Chapter`, `Subject`, or
  `SyllabusGraph` locally.
