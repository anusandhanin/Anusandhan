# Database Observability

DEV-only Supabase fingerprinting layer that enriches Query Telemetry V3 with
per-request metadata for every PostgREST + RPC call, without modifying any
application query, schema, RLS policy, or Supabase configuration.

Everything ships behind `import.meta.env.DEV` and is tree-shaken from
production bundles.

---

## Instrumentation architecture

- `src/lib/query-telemetry/supabase-fingerprint.ts` monkey-patches
  `window.fetch` once, from inside `attachTelemetry` (collector.ts).
- Any request whose URL contains `/rest/v1/` is inspected before and after
  the original fetch runs. Application code is untouched.
- Origin is detected from `VITE_SUPABASE_URL`; a defensive path check covers
  proxied setups.
- Records land in a bounded ring buffer (800 entries) alongside the query
  telemetry stream and share the same event bus (`notify()`) so the
  dashboard re-renders reactively.

## Query fingerprinting

Each captured `SupabaseCall` records (where inferable from the request):

| Field | Source |
| --- | --- |
| `kind` (`table` / `rpc`) | URL path (`/rest/v1/{table}` vs `/rest/v1/rpc/{fn}`) |
| `target` | Table or RPC function name |
| `operation` | HTTP method + `Prefer` header (`SELECT`, `INSERT`, `UPDATE`, `UPSERT`, `DELETE`, `RPC`) |
| `columns` / `wildcard` | Parsed from `?select=` |
| `filters` | Query params matching PostgREST operators (`eq`, `in`, `ilike`, …) |
| `order`, `limit`, `offset`, `range` | Query params + `Range` header |
| `single` | `Accept: application/vnd.pgrst.object+json` |
| `status`, `ok`, `durationMs`, `bytes`, `rows`, `totalRows` | Response |
| `feature`, `route`, `ownerHint` | Derived from current route + stack |
| `fingerprint` | Canonical shape (`op kind:target cols=… filt=… …`) |
| `costScore`, `costBand` | See below |

The fingerprint is the primary dedupe key across dashboards.

## Optimization rules

The Database tab surfaces suggestions from `computeSupabaseSuggestions`:

- **`select("*")`** — narrow to the columns actually used.
- **Wide selects** — 12+ distinct columns requested from a single table.
- **Hot target** — 25+ calls to the same table/RPC in the session.
- **N+1** — same fingerprint fires ≥ 5× within 3s on the same route
  (`detectNPlusOne`). Prefer `.in()` or an embedded resource.
- **Duplicate owners** — one fingerprint issued by ≥ 2 distinct hook or
  component call sites (`detectDuplicateOwners`). Hoist into a shared hook.
- **Frequent** — top fingerprints fired ≥ 10× — verify `staleTime` and
  invalidation scope.

## Estimated cost methodology

Internal score only — **not** a Supabase billing metric.

```
score = durationMs
      + bytes / 512      // 1 pt per 0.5 KB
      + rows * 0.5
      + (wildcard ? 25 : 0)
```

Bands: `very-low <20 · low <80 · medium <250 · high <750 · very-high ≥750`.

Route bands aggregate call scores with wider thresholds
(`very-low <100 · low <400 · medium <1200 · high <3000 · very-high ≥3000`).

## Database dashboard

Query Telemetry dashboard → **database** tab. Sub-views:

- **Summary** — totals (calls, R/W, RPCs, bytes, rows, cost) + top features.
- **Targets** — every table/RPC with per-operation counts, avg latency,
  bytes, rows, cost, wildcard hits, distinct columns requested.
- **Routes** — per-route heatmap: reads, writes, bytes, cost band, top
  targets touched (fulfils Phase 8).
- **Leaderboards** — slowest, largest payloads, highest cost, most frequent
  fingerprints (Phase 5).
- **N+1** — grouped findings with count, window, distinct filter values,
  total bytes (Phase 6).
- **Columns** — per-table column-usage audit + wildcard counter (Phase 7).
- **Suggestions** — merged output of the rules above (Phases 3 + 6).
- **Calls** — raw ring buffer for spot debugging.

Public API (all DEV-only):

```ts
import {
  getSupabaseCalls,
  computeSupabaseOverview,
  summarizeByTarget,
  summarizeByRoute,
  summarizeByFeature,
  slowest, largest, costliest, mostFrequent,
  detectNPlusOne,
  detectDuplicateOwners,
  columnUsage,
  computeSupabaseSuggestions,
  resetSupabaseCalls,
} from "@/lib/query-telemetry";
```

## Constraints honored

- No new tables, buckets, edge functions, RLS or auth changes.
- No modifications to any existing query.
- No production bundle impact — module is imported lazily behind
  `import.meta.env.DEV` from `attachTelemetry`.
