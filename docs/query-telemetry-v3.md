# Query Telemetry V3 — Performance Intelligence

DEV-only observability layer built on top of Query Telemetry V2. Provides
performance budgets, route scoring, historical trends, regression detection,
lifecycle timelines, fingerprinting, and rule-based optimization suggestions.

Zero production impact: every module lives under `src/lib/query-telemetry/`
and is imported behind `import.meta.env.DEV`.

## Modules

| Module | Responsibility |
| --- | --- |
| `budgets.ts` | Configurable per-metric budgets + violation detection |
| `scoring.ts` | 0–100 route performance score with deduction reasons |
| `history.ts` | Session snapshots persisted to `localStorage` (last 50 / 30 days) |
| `regression.ts` | Compare current session against average / previous baseline |
| `suggestions.ts` | Rule-based optimization engine (no AI) |
| `fingerprint.ts` | Parse queryKeys into best-effort Supabase fingerprints |
| `lifecycle.ts` | Query event timeline: requested → network → success → invalidated → refetched |
| `html-report.ts` | Standalone HTML report + Markdown summary exports |

## Performance Budgets

Default budgets (override with `setBudgets`):

| Metric | Budget |
| --- | --- |
| `durationMs` | 1000 ms |
| `payloadBytes` | 100 KB |
| `rows` | 500 |
| `dbCost` | 75 000 |
| `retries` | 3 |
| `duplicateOwners` | 1 |
| `refetches` | 3 |
| `invalidations` | 5 |
| `blockingMs` | 2000 ms |
| `minCacheHitRate` | 0.4 |
| `blockingQueries` | 6 |

Violations are classified `warn` (≤1.5× over budget) or `error` (>1.5×).

## Route Score

`computeRouteScores()` starts at 100 and deducts for:

- Too many blocking queries
- High blocking time
- Large route payload
- Low cache hit rate
- Duplicate owners
- High DB cost
- Excessive refetches
- Budget violations

Grades: **Excellent** ≥90 · **Good** ≥75 · **Fair** ≥60 · **Poor** ≥40 · **Critical** <40.

## Lifecycle Model

Derived from records + invalidations:

```
requested → cache-lookup | network → success | error → invalidated → refetched
```

## Fingerprinting

Parses conventions from the codebase's query keys, e.g.
`["profile-row", uid, { select: ["id","xp"] }]` becomes
`SELECT (id, xp) FROM profiles`. Best-effort; keys not matching the
conventional shape fall back to `generic`.

## Optimization Rules

| Trigger | Suggestion |
| --- | --- |
| `avgBytes > payloadBytes` | Split summary/detail query |
| `owners.size > duplicateOwners` | Hoist into shared hook |
| `dbCost > budget.dbCost` | Narrow SELECT / paginate |
| `refetches > budget.refetches` | Reduce refetch frequency |
| `invalidations > budget.invalidations` | Check invalidation graph |
| `retries > budget.retries` | Retry storm — cap retries |
| `avgDurationMs > budget.durationMs` | Consider caching / precompute |
| `route.queries > blockingQueries` | Defer non-critical queries |

## Regression Detection

`detectRegressions()` classifies every core metric against the historical
average (falling back to previous session):

- 🟢 Improved — outside tolerance in the good direction
- 🟡 Neutral — within tolerance
- 🔴 Regressed — outside tolerance in the bad direction

## Historical Storage

`localStorage["qt.v3.history"]` holds up to 50 session snapshots for the
last 30 days. Snapshots include per-route scores so trend charts and route
regressions survive across page reloads.

## Dashboard Architecture

The V2 dashboard is preserved. V3 adds tabs:

- **Route Health** — worst-first ranking with score + reasons
- **Budgets** — live violation list; sliders to tune budgets
- **Suggestions** — top optimization opportunities
- **Compare** — current vs previous / best / average
- **Trends** — sparklines across recent sessions
- **Lifecycle** — per-key timeline
- **Fingerprints** — inferred SQL shape

Search, filter (route / feature / owner / violations), pin, and collapse
work over the queries table.

## Public API

All exports flow through `@/lib/query-telemetry`:

```ts
import {
  getBudgets, setBudgets, detectAllViolations,
  computeRouteScores, computeSuggestions,
  getCompareSet, getTrendPoints, persistCurrentSession,
  detectRegressions, detectRouteRegressions,
  computeLifecycle, fingerprintKey, formatFingerprint,
  exportHTMLReport, exportPerformanceSummary,
} from "@/lib/query-telemetry";
```
