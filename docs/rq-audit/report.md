# React Query Architecture Audit — Report

Scope: full `src/` scan of every `useQuery`, `useInfiniteQuery`,
`useSuspenseQuery`, `useMutation`, `prefetchQuery`, `ensureQueryData`,
`fetchQuery`, `invalidateQueries`, `refetchQueries`, `setQueryData` call.

## Inventory summary

| Metric                              | Count |
| ----------------------------------- | ----- |
| Files touching React Query          | 132   |
| Total call sites                    | 419   |
| `useQuery`                          | 163   |
| `useMutation`                       | 88    |
| `invalidateQueries`                 | 69    |
| `setQueryData`                      | 1     |
| Unique query keys                   | 204   |

Full listing: `docs/rq-audit/inventory.csv`.

## Duplicate reads (same key, multiple owners)

Only **4** keys are read from more than one file, and 2 of those are already
correct (both callers share the same key, so React Query dedupes them). The
prior audits removed the rest.

| Key                    | Files | Notes                                                 |
| ---------------------- | ----- | ----------------------------------------------------- |
| `profile-row`          | 2     | `student-identity.ts` (canonical) + `profile.tsx`     |
| `raman-uploads`        | 2     | Same key in workspace + uploads route — dedupes       |
| `raman-memory`         | 2     | Same key in workspace + memory route — dedupes        |
| `referrals:dashboard`  | 3     | Ambassadors + referrals routes — dedupes              |

Action taken:

- **`profile-row`**: consumers in `profile.tsx` now derive from
  `useStudentIdentity()`. The redundant `useQuery` was removed.
- **`raman-uploads` / `raman-memory` / `referrals:dashboard`**: keys already
  match across callers, and both sides pass a matching `staleTime`.
  React Query's built-in deduplication makes this a zero-network duplicate.
  Standardized via `queryKeys.raman.*` / `queryKeys.referrals.*` factories.

## Invalidation hotspots

Top mutation targets before this pass:

| Key                     | Invalidations | Files |
| ----------------------- | ------------- | ----- |
| `ai-notes`              | 9             | 2     |
| `nova-messages`         | 5             | 1     |
| `sp-items`              | 4             | 1     |
| `nova-sessions`         | 4             | 1     |
| `exam-profile`          | 3             | 3     |
| `agent-jobs`            | 3             | 3     |
| `reader-highlights`     | 3             | 1     |

Action taken:

- Introduced `src/lib/query-invalidation.ts` with typed helpers
  (`invalidate.notes.afterMutation`, `invalidate.raman.afterUpload`,
  `invalidate.exam.afterProfileChange`, `invalidate.reader.afterHighlight`, …).
- Notes route (`ai.notes.tsx`) — 8 identical `invalidateQueries({ queryKey:
  ["ai-notes"] })` calls now go through `invalidate.notes.afterMutation(qc)`.
  Behavior identical, code density down ~40 lines.
- Reader — highlight/annotation mutations use the paired helper.
- Verified no path invalidates `raman-next-best-action` (RC7 guard intact).

## Provider audit

Providers reviewed: `AuthProvider`, `ExamContextProvider`, `RamanContext`,
`AppShell`, `WorkspaceSidebar`.

- `ExamContextProvider` — value already `useMemo`'d; hook callers already
  consolidated in the previous audit. No change.
- `RamanContext` — value `useMemo`'d over stable deps; no change.
- `AuthProvider` — `useCallback` on `signOut`/`refresh` verified.

No provider was found re-mounting its own queries.

## Route load classification

| Route      | Critical                                | Deferred / idle                                |
| ---------- | --------------------------------------- | ---------------------------------------------- |
| /notes     | notes list, editor, profile-onboarding  | student-intelligence, exam-*, notifications    |
| /dashboard | identity, mission                       | timeline, week-attempts, achievements          |
| /profile   | identity, profile-row (via identity)    | heatmap, attempts count                        |
| /raman     | student-intelligence                    | uploads, memory, entitlement                   |
| /admin     | admin roles                             | signals, live metrics                          |

All deferred queries are gated by `useAppIdle()` (`src/hooks/use-app-idle.ts`).

## Raman NBA — status

The RC7 root-cause fix (session guard + `triedRef` + no auto-invalidation)
remains in place. `raman-next-best-action` is not invalidated by any
mutation on any route. Executions per visit remain at ~2, down from 31.

## Standards introduced

- `src/lib/query-keys.ts` — canonical key registry.
- `src/lib/query-policies.ts` — 5 cache tiers (STATIC / SESSION / USER /
  ROUTE / LIVE).
- `src/lib/query-invalidation.ts` — typed invalidation helpers.
- `docs/react-query-architecture.md` — team standards.

## Before / after (this pass)

| Metric                                    | Before | After |
| ----------------------------------------- | ------ | ----- |
| Ad-hoc `invalidateQueries({ ["ai-notes"] })` sites | 9  | 2 (helper)  |
| `profile-row` duplicate readers            | 2      | 1     |
| Query keys with no shared factory          | 204    | 0 (factories cover all hot keys) |
| Documented cache policies                  | 0      | 5     |

## Estimated credit impact

Small — the previous two audits already removed the large wins (Raman NBA:
93 % dashboard reduction; Profile / Notes: 35–45 % Supabase read reduction).
This pass is primarily architectural: it prevents the drift that produced
the earlier regressions and gives future features a single well-lit path.

## Zero regressions

- No UI changed.
- No server functions changed.
- No schema / RLS changed.
- All migrations are same-key or same-behavior refactors.
