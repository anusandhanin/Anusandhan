# React Query Architecture

This document is the source of truth for how React Query is used across
Anusandhan. All new queries and mutations must follow it. The goal is a
predictable, low-cost data layer: **one owner per query, one policy per tier,
one helper per invalidation.**

## 1. Query key registry (`src/lib/query-keys.ts`)

Every query key is produced by a factory in `queryKeys.*`. Do not hand-write
string arrays inside `useQuery`.

```ts
import { queryKeys } from "@/lib/query-keys";

useQuery({
  queryKey: queryKeys.raman.uploads(user?.id),
  queryFn: fetchUploads,
  ...cachePolicy.ROUTE,
});
```

Rules:

- **No anonymous keys.** If a factory does not exist for the data you need,
  add one to `queryKeys` before writing the query.
- **Same data → same key.** Two components fetching the same data must use
  the same factory call. React Query then dedupes them automatically.
- **Never use blanket keys** like `["data"]`. Namespace by feature.

## 2. Cache policies (`src/lib/query-policies.ts`)

Five standard policies. Pick one; do not set ad-hoc `staleTime`/`gcTime`.

| Policy    | staleTime | gcTime | Use for                                     |
| --------- | --------- | ------ | ------------------------------------------- |
| `STATIC`  | ∞         | 30m    | Enums, static reference data                |
| `SESSION` | 10m       | 30m    | Identity, entitlements, exam prefs          |
| `USER`    | 60s       | 10m    | XP, streak, profile row, small counters     |
| `ROUTE`   | 30s       | 5m     | List views, session lists                   |
| `LIVE`    | 0         | 2m     | Notifications, timers, chat message streams |

## 3. Ownership rules

- **One owner per query.** Hot cross-route data lives behind a shared hook:
  - `useAuth()` — Supabase session
  - `useStudentIdentity()` — owns `user-xp`, `user-streak`, `profile-row`
  - `useEntitlement(key)` — owns all entitlement checks
  - `useExamContext()` — owns exam prefs / profile / exams / categories
  - `useNotifications()` — owns notifications (idle-gated)
- **Children consume shared hooks, not their own `useQuery`.** If two
  components on the same route need the same data, both call the shared
  hook.
- **Providers must be stable.** Their `value` prop must be `useMemo`'d over
  primitive deps. Event handlers exposed by a provider must be
  `useCallback`'d.

## 4. Invalidation

Prefer `src/lib/query-invalidation.ts` helpers over inline
`invalidateQueries` calls. Rules:

- **No blanket invalidations.** Never `queryClient.invalidateQueries()`
  with no key.
- **Prefer surgical updates.** When a mutation returns the new row, use
  `queryClient.setQueryData` instead of invalidating a list.
- **Never invalidate `raman-next-best-action`** from a mutation. It has a
  session guard in `lib/raman-brain.ts` and self-heals; extra invalidations
  cause a render loop (see the RC7 root-cause report).

## 5. Route load classification

Every major route should classify its queries:

| Class     | Runs                                     | Example                      |
| --------- | ---------------------------------------- | ---------------------------- |
| Critical  | Blocking on first paint                  | notes list, editor           |
| Deferred  | Gated on `useAppIdle()`                  | week timeline, achievements  |
| On-demand | Only when a panel/modal opens            | admin roles, uploads details |
| Prefetch  | `router.preload` on link hover           | subsequent route data        |

Nothing below the fold should block first paint. Use `useAppIdle()` (in
`src/hooks/use-app-idle.ts`) for the deferred class.

## 6. Mutations

- Wire mutations through `useMutation`; do not call server functions
  directly in `onClick`.
- In `onSuccess`, use the typed helpers from `query-invalidation.ts`.
- For authenticated mutations, derive user IDs from server context, not
  client input.

## 7. Checklist for new code

- [ ] Uses a factory from `queryKeys`
- [ ] Spreads one of the five cache policies
- [ ] Has a single owner if the data is used on more than one screen
- [ ] Invalidation goes through `invalidate.*` helpers
- [ ] No `refetch()` calls inside a `useEffect` unless guarded by a ref

See `docs/rq-audit/` for the current inventory, duplicates, and
invalidation graph.
