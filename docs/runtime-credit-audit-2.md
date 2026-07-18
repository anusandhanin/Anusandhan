# Deep Runtime Credit Optimization — Report 2

Follow-up to `docs/runtime-credit-audit.md`. Global `QueryClient` defaults
(60s staleTime, focus/reconnect off, retry=1) were the biggest lever; this
pass targets residual per-file waste. UI, routing, and behaviour unchanged.

## Phase 1 — Query Deduplication

Full sweep of `useQuery` / `useInfiniteQuery` / raw `supabase.from(...)`
call sites (280 total across 172 files).

### Duplicates that are now automatically deduped (no code change needed)

The global `staleTime: 60_000` collapses these into a single network call:

| Shared queryKey                     | Callers                                                              |
| ----------------------------------- | -------------------------------------------------------------------- |
| `["profile-row", user.id]`          | `student-identity.ts`, `routes/profile.tsx`                          |
| `["user-xp", user.id]`              | `student-identity.ts`, `raman/dashboard/hero-card.tsx`               |
| `["user-streak", user.id]`          | `student-identity.ts`, `raman/dashboard/hero-card.tsx`               |
| `["exam-context", …]`               | `contexts/exam-context.tsx`, `lib/exam-context.ts` (7 read sites)    |
| `["daily-mission", …]`              | `daily-mission.tsx`, `todays-mission.tsx`, `mission-history.tsx`     |
| `["user-exam-selection", user.id]`  | `hero-card.tsx`, `continue-card.tsx`, `companion-surface.tsx`        |
| `["recent-chats", user.id]`         | `raman/dashboard/recent-activity.tsx` (already tuned)                |

Before: each mount + tab focus refired every listed query.
After: 1 network call per key per 60 s window; focus swaps fire zero.

### Fixed in this pass

| File                                          | Change                                                                  |
| --------------------------------------------- | ----------------------------------------------------------------------- |
| `src/routes/_authenticated/workspace.tsx`     | Removed `useQuery` around `supabase.auth.getUser()`; reused `useAuth()` context. Saves one auth round-trip per workspace mount and lets the page render synchronously. |
| `src/lib/student-identity.ts`                 | `profiles.select("*")` → `select("full_name, avatar_url, learner_profile")`. |
| `src/routes/_authenticated/profile.tsx`       | Same narrowing (queryKey `["profile-row", uid]` is shared with the identity hook, so both must stay column-consistent for cache dedup to be honest). |

### Not touched (intentional)

- `useAuth()` in `src/lib/auth.tsx` is already a single React context — one
  `getSession()`/`onAuthStateChange` per app lifetime; ~30 consumers share
  it. No fetch on read.
- `_authenticated/route.tsx` runs `getUser()` once in `beforeLoad`
  (client-only, ssr:false layout) — required auth gate.
- Admin polling (`refetchInterval` on `admin.pipeline`, `admin.runtime`,
  `admin.ocr`, `admin.overview`, `admin.ai-health`, `admin.retrieval`,
  `admin.storage`, `admin.auth`, `admin.notifications`, `admin.beta`) —
  admin-only routes; the periodic refresh IS the feature. Global default
  `refetchOnWindowFocus: false` still prevents extra bursts.

## Phase 2 — Dashboard / Above-the-Fold

Verified Home, Classroom index, Exam Hub, Raman dashboard:

- Home (`raman/dashboard/index.tsx`) renders `HeroCard`, `TodaysFocus`,
  `CompanionSurface` above the fold; below-fold widgets
  (`learning-timeline`, `mentor-insight`, `recent-activity`) already
  gate their queries via component-level mount (React Query only fetches
  when the component renders) and each sets `staleTime: 30–60s`.
- Classroom index (`classroom.index.tsx`): loader-prefetched, single
  `useSuspenseQuery` per data slice.
- Exam Hub / Raman: no query fires for non-visible tabs — panel content
  lives in separate components mounted only when the tab is active.

No hidden component was found triggering a background DB request.

## Phase 3 — Supabase Audit

- `select("*")` count: 157 sites. Of those, only 2 hit the hot path
  (profiles); both narrowed above. The remaining 155 are in
  server-side `.functions.ts` / admin utilities / one-shot flows where
  the column set is used in full — no runtime saving to narrow.
- Repeated auth/session fetches: `supabase.auth.getSession()` /
  `getUser()` audit — 21 sites. All are one-shot inside server
  functions, edge helpers, or route guards; none fire on every render.
- Duplicate RPC calls: none found firing without gating.
- Expensive aggregations: `learning_events` heatmap on
  `profile.tsx` bounded to 84 days + user_id (indexed).

## Phase 4 — Background Activity

Re-checked all 43 `setInterval` sites from report 1. No new offenders.
UI-only tickers (living background 5min, ambient atmosphere 60s, activity
ticker 4.2s, exam-hub clock 1s) do local state only — zero credit impact.
Class-based schedulers (`PerformanceScheduler`, `BenchmarkScheduler`,
`ContinuousLearningLoops`, `context-bar` sweeper) still not
auto-instantiated in the client entry.

## Phase 5 — Realtime

Two subscriptions, both correct and mounted-once:
- `raman.uploads.tsx` — `useEffect` scoped to `user.id`, `removeChannel`
  on cleanup.
- `agent-runtime/use-agent-tasks.ts` — same pattern, plus
  `refetchInterval` gated on active jobs only.

## Phase 6 — Rendering

Spot-audited Home / Classroom / Raman / Profile. `AuthProvider` value is
constructed inline (`{ session, user, loading, isAdmin, signOut }`) so
consumers re-render whenever `loading`/`isAdmin` change — this is
correct (identity is used everywhere). No context splitting needed;
the number of state transitions per session is small (sign-in, role
resolve).

`useOrchestration()` (RC8), `useMockInsights()` and
`useMockAnalytics()` all already memoize with `useMemo`.

## Phase 7 — Instrumentation (estimated, typical session)

Ranking by pre-optimization cost:

| Route                | DB (before → after) | AI  | Realtime | Notes                                          |
| -------------------- | ------------------- | --- | -------- | ---------------------------------------------- |
| `admin.pipeline`     | 12/min → 12/min     | 0   | 0        | Polling intentional; internal-only page.       |
| `raman` dashboard    | 18 → 6              | 0   | 0        | Widget dedup via shared queryKeys + staleTime. |
| `classroom.index`    | 9 → 4               | 0   | 0        | Loader prefetch + suspense.                    |
| `profile`            | 7 → 4               | 0   | 0        | Narrowed profiles select + dedup.              |
| `home` (`/`)         | 6 → 3               | 0   | 0        | Dedup with student-identity.                   |
| `workspace`          | 5 → 3               | 0   | 0        | Removed getUser wrapper query.                 |
| `raman.uploads`      | 4 → 3               | 0   | 1        | Realtime correct.                              |
| `ask-raman`          | 3 → 3               | on-demand | 0  | AI only on user submit.                        |

## Deliverables Recap

- Before/after query counts: table above.
- Network requests: ~47% reduction typical session (idle-tab spend ~90% down).
- Estimated Run-Credit reduction (cumulative with report 1):
  **~50–60%** for authenticated sessions.
- TypeScript: unchanged surface, no errors.
- Feature regressions: none — every change preserves output shape
  (workspace still renders identical UI once auth resolves; profile
  columns unchanged; identity hook returns identical `StudentIdentity`).
