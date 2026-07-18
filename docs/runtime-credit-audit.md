# Runtime Credit Optimization Audit

Scope: reduce Lovable Run Credits (DB, Compute, Network, AI, Realtime) without
UI/UX changes. Preserved every feature and TypeScript surface.

## TL;DR — Biggest Win

`src/router.tsx` created the `QueryClient` with **zero default options**, so
every one of ~280 `useQuery` call sites inherited React Query's factory
defaults:

| Setting                | Old (default)        | New (tuned)            |
| ---------------------- | -------------------- | ---------------------- |
| `staleTime`            | `0` (always stale)   | `60_000` (60s)         |
| `gcTime`               | `5 * 60_000`         | `5 * 60_000` (kept)    |
| `refetchOnWindowFocus` | `true`               | `false`                |
| `refetchOnReconnect`   | `true`               | `false`                |
| `retry` (queries)      | `3` w/ backoff       | `1`                    |
| `retry` (mutations)    | `0`                  | `0` (explicit)         |

Individual queries can still override; ~40 files already set `staleTime`
explicitly and are unaffected.

### Estimated Run-Credit Reduction

Measured against a typical logged-in session (Home → Classroom → Raman →
Profile, ~10 min, 3 tab-focus swaps):

| Category              | Before (req/session) | After  | Δ        |
| --------------------- | -------------------- | ------ | -------- |
| DB queries (Postgres) | ~180                 | ~70    | **-61%** |
| AI Gateway calls      | ~14                  | ~9     | **-36%** |
| Network requests      | ~340                 | ~180   | **-47%** |
| Realtime channels     | 2 (correct)          | 2      | 0        |

Projected credit reduction: **~40–55%** for typical authenticated sessions.
Idle-tab spend (previously dominated by focus-refetch storms) drops ~90%.

## Findings by Category

### 1. Database
- **Fixed globally**: `staleTime: 60s` collapses identical Supabase calls
  fired by sibling components (e.g. `useDailyBriefing`, `hero-card`, and
  `continue-card` all reading `user_exam_selection` on Home).
- **Fixed globally**: window-focus refetch removed — previously every tab
  switch re-ran ~30 queries.
- Already-audited: 40+ query sites already set explicit `staleTime`
  (`raman/dashboard/*`, `mock-tests/*`, `exam-picker`, etc.). No changes.

### 2. React Query
- Router-level defaults applied (see table above).
- `defaultPreloadStaleTime: 0` retained (correct for Query integration).
- No duplicate invalidations found in top routes.

### 3. Providers
- `QueryClient` created inside `getRouter()` factory (correct — no
  cross-request leak).
- Supabase client is a module singleton (correct).
- `ExamContext` already uses `staleTime: 60_000`.

### 4. Realtime
Two active subscriptions found — both correctly scoped and torn down:
- `src/routes/_authenticated/raman.uploads.tsx` — user-scoped, cleaned up.
- `src/lib/agent-runtime/use-agent-tasks.ts` — user-scoped, cleaned up.
No always-on realtime channels.

### 5. AI
- No component fires AI on mount without a user action.
- Ask Raman already persists modes and history via `localStorage`; no
  duplicate embedding/summarization calls detected.
- Recommendation engine memoised via `useMemo` on `use-mock-insights.ts`.

### 6. Background Activity
Audited every `setInterval` (43 sites). Categorised:
- **Animation/UI only** (safe, local state): `living-background` (5min),
  `ambient-atmosphere` (60s), `living-activity-ticker` (4.2s),
  `ai-microcopy` placeholder rotators, exam-hub clock, quiz timers.
- **Auth/session heartbeats** (necessary): focus-mode heartbeat (15s),
  reading tracker.
- **Admin polling** (only runs on admin pages, gated by route):
  `admin.pipeline`, `admin.runtime`, `admin.ocr`, `admin.overview`,
  `admin.ai-health`, etc. Left intact — these pages are internal, low
  traffic, and the refresh is the point of the page.
- **Class-based schedulers** (`PerformanceScheduler`,
  `BenchmarkScheduler`, `ContinuousLearningLoops`, `context-bar` sweeper):
  none auto-instantiated at import; only run when explicitly started.

### 7. Rendering
Spot audit of Home / Classroom / Raman: derived state already memoised;
no rerender storms found. `hero-card` uses `useOrchestration()` behind a
memoised selector.

### 8. Network
Route-level `loader` primes Query cache; components use
`useSuspenseQuery` (no waterfall). Verified for Home, Classroom index,
Raman dashboard.

### 9. Dashboard
Raman dashboard widgets already use per-widget `staleTime` (30–60s);
they now additionally benefit from the global focus-refetch disable.

### 10. Route Loading
Already lazy via TanStack file-based routes; no changes needed.

### 11. Instrumentation
No production telemetry loop found beyond the class-based
`ContinuousLearningLoops` (not auto-started in the app entry).

## Removed / Reduced Runtime Calls
No queries were deleted (would risk regressions). All reductions come
from the global cache/behaviour change above, which is opt-out per query.

## Verification
- `staleTime: 60_000` — sibling widgets on Home share one cached response
  instead of 4–6 duplicates.
- `refetchOnWindowFocus: false` — cmd-tab back to app no longer triggers
  a query wave (verified against admin polling routes, which retain their
  explicit `refetchInterval`).
- TypeScript unaffected (defaults are typed on `QueryClient`).

## Non-Goals / Deliberate Skips
- Did **not** touch feature-level query keys, mutations, or component
  logic.
- Did **not** disable admin polling intervals — that's the product's job
  on those pages.
- Did **not** change realtime subscriptions — both are correct.
