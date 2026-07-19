# React Query Architecture Consolidation

Turn the ad-hoc `useQuery` landscape into an owned, keyed, and consistently cached system. Preserve every feature and route; only touch data-fetching wiring.

## 1. Inventory & mapping (read-only pass)

Script-driven scan of `src/` — no code changes yet.

- Grep every `useQuery`, `useInfiniteQuery`, `useSuspenseQuery`, `useMutation`, `prefetchQuery`, `ensureQueryData`, `fetchQuery`, `invalidateQueries`, `refetchQueries`, `setQueryData`.
- Emit `docs/rq-audit/inventory.csv` with: file, key, hook, component, route, staleTime, gcTime, enabled, retry, refetch flags, polling.
- Emit `docs/rq-audit/duplicates.md` — keys mounted by more than one component on the same route.
- Emit `docs/rq-audit/invalidations.md` — every invalidation source and the keys it touches.
- Emit `docs/rq-audit/routes.md` — per major route (Dashboard, Profile, Journey, Quest, Classroom, Exam Hub, Notes, Flashcards, Raman, Mock Tests, Admin): critical / deferred / on-demand classification.

## 2. Query key registry + factories

New `src/lib/query-keys.ts` — the single source of truth. Feature-scoped factories, e.g.:

```text
queryKeys.user.xp(uid)          -> ["user","xp",uid]
queryKeys.user.streak(uid)      -> ["user","streak",uid]
queryKeys.entitlement(key,uid)  -> ["entitlement",key,uid]
queryKeys.raman.uploads(uid)    -> ["raman","uploads",uid]
queryKeys.raman.memory(uid)     -> ["raman","memory",uid]
queryKeys.exam.prefs()          -> ["exam","prefs"]
queryKeys.exam.profile(uid)     -> ["exam","profile",uid]
```

New `src/lib/query-options.ts` — `queryOptions()` per feature with a fixed cache policy (Static / Session / User / Route / Live / OnDemand). Every consumer imports one of these instead of hand-writing key + queryFn.

Migration is mechanical: replace inline `useQuery({ queryKey: [...], queryFn })` with `useQuery(userQueries.xp(uid))`.

## 3. Shared owner hooks (dedup by contract, not by luck)

Promote hot cross-route queries to single owner hooks that thin components consume:

- `useEntitlement(key)` — already landed; migrate any remaining callers.
- `useStudentIdentity()` — already the owner for `user-xp` / `user-streak` / `profile-row`; audit for any straggler inline copies.
- `useNotifications()` — one owner, gated on idle.
- `useExamContext()` — already the owner for prefs / profile / exams / categories.
- `useRamanContext()` — one owner for `student-intelligence` + `raman-*` derived data.
- `useContinueLearning()`, `useMissionHistory()`, `useWeekAttempts()` — hoist if multiple components consume.

Rule: if two components on the same route need the same data, both call the shared hook — never inline the query twice.

## 4. Cache policy standards

Assign every query one of five policies via `queryOptions`:

```text
STATIC       staleTime: Infinity      gcTime: 30m   (enum/reference data)
SESSION      staleTime: 10m           gcTime: 30m   (identity, entitlements, prefs)
USER         staleTime: 60s           gcTime: 10m   (xp, streak, profile row)
ROUTE        staleTime: 30s           gcTime: 5m    (list views, session data)
LIVE         staleTime: 0             gcTime: 2m    (notifications, timers)
```

Kill the current mix of ad-hoc / missing `staleTime` (main source of drift-refetches after the previous Profile fix).

## 5. Invalidation graph + surgical updates

For every mutation, list the exact keys it must invalidate. Store as typed helpers:

```text
invalidate.raman.afterUpload(qc, uid)
invalidate.raman.afterMemoryEdit(qc, uid)
invalidate.exam.afterPrimarySwitch(qc)
invalidate.notes.afterMutation(qc, noteId)
```

- Replace `invalidateQueries({ queryKey: ["ai-notes"] })` fired 8× in `notes.tsx` with one helper.
- Where the mutation returns the new row, use `setQueryData` instead of invalidate (e.g. note rename, folder update, memory pin).
- Verify Raman NBA guard from prior fix remains — no new invalidator touches `raman-next-best-action`.

## 6. Provider audit

For each provider (`ExamContextProvider`, `RamanContext`, `AuthProvider`, `AppShell`), confirm:

- `useMemo` deps only include primitives / stable references.
- Value objects don't include new closures per render (`refresh: () => ...` must be `useCallback`'d).
- No provider re-mounts its own queries because a parent state flip.

Fix any offenders.

## 7. Route load classification

Update each major route so only critical queries block first paint; the rest are gated on `useAppIdle()` (already exists) or fetched on panel open:

- Dashboard: identity, mission → critical. Timeline, week-attempts → idle.
- Profile: identity, profile-row → critical. Heatmap, achievements → idle.
- Notes: notes list + editor → critical. All globals already idle-gated.
- Raman dashboard: `student-intelligence` → critical. Entitlement, uploads, memory → idle.
- Mock/Exam Hub/Classroom/Quest/Journey: same pattern.

## 8. Docs & verification

- Write `docs/react-query-architecture.md` — the standards (registry, factories, ownership rules, cache tiers, invalidation helpers, "no blanket invalidations", "no anonymous keys").
- Write `docs/rq-audit/report.md` — before/after: duplicate hooks per route, invalidation counts per mutation, estimated credit savings, remaining exceptions.
- Run `tsgo --noEmit`. Zero TypeScript regressions.
- Spot-check Dashboard, Profile, Raman dashboard, Notes in the preview — same UI, same behavior, fewer network calls.

## Out of scope

- No UI redesign.
- No feature removal.
- No changes to server functions, RLS, or schema.
- No new dependencies.

## Technical details

Files touched (expected):
- New: `src/lib/query-keys.ts`, `src/lib/query-options.ts`, `src/lib/query-invalidation.ts`, `docs/react-query-architecture.md`, `docs/rq-audit/*`.
- Edit: every route/component with inline query keys (mechanical rewrite to factories).
- Edit: providers whose value objects create fresh closures each render.

Rollout order: inventory → registry + factories → shared hooks migration → cache policy pass → invalidation helpers → provider tightening → per-route idle gating → docs → verify.
