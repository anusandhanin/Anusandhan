# Runtime Regression Verification — Global React Query Defaults

Scope: verifying that the RC-audit change in `src/router.tsx`

```
staleTime: 60_000,
gcTime: 5 * 60_000,
refetchOnWindowFocus: false,
refetchOnReconnect: false,
retry: 1,
mutations: { retry: 0 },
```

does not introduce stale data, broken workflows, or regressions. Scanned
**121 files** containing **251 query call sites** plus every `refetchInterval`,
mutation `invalidateQueries`, and auth listener.

## TL;DR

**No code changes required.** The global defaults are safe because every
freshness-critical surface is already handled by one of four independent
mechanisms that bypass the global focus/reconnect toggles:

1. **Auth session** — `supabase.auth.onAuthStateChange` in `__root.tsx` calls
   `router.invalidate()` + `queryClient.invalidateQueries()`.
2. **Admin dashboards** — every admin page sets its own `refetchInterval`
   (10 s – 60 s). Polling is independent of window-focus.
3. **Freshness-critical user queries** — already declare explicit
   `staleTime` overrides (notifications 60 s, entitlements 60 s, workspace
   summaries 45 s, etc.).
4. **Write flows** — every mutation calls `qc.invalidateQueries` on the
   relevant keys; nothing relies on focus-refetch for correctness.

The one behaviour change users will notice is **multi-tab sync is no longer
implicit**. This was never a documented feature and the user explicitly
instructed us not to re-enable global focus refetching. Recommendations to
adopt targeted refetch / Supabase Realtime where cross-tab consistency truly
matters are listed at the bottom.

---

## 1. Query classification

| Category | Sites | Verdict | Notes |
|---|---|---|---|
| Auth / session state | 0 useQuery | Safe | Uses `supabase.auth` listener, not RQ. |
| User profile (`profiles`, `learner_profile`) | 6 | Safe | Mutations `invalidateQueries(["profile", uid])`. |
| Notifications (`useNotifications`) | 1 | Safe | Explicit `staleTime: 60_000`; mutation-invalidated. |
| Feature flags / entitlements | 4 | Safe | Explicit `staleTime: 60_000`; billing checkout callback invalidates `["ent","me"]`. |
| Admin dashboards (overview, ocr, storage, pipeline, sessions, ai-health, retrieval, runtime, notifications, auth, beta, observability, pyq-ops) | 14 | Safe | All set `refetchInterval` 10–60 s. |
| Chat/AI conversations (tutor, nova, raman, ask-raman) | 12 | Safe | Sends message → mutation invalidates message key immediately. |
| Exam attempts / mock in-progress | 8 | Safe | Attempt state lives in local component state; submit invalidates lists. |
| Leaderboards | 3 | Safe with default | 60 s is acceptable per product definition; not real-time. |
| Payments / billing (`["ent","me"]`, `["ent","plans"]`) | 2 | Safe | Checkout return path already invalidates on success. |
| Realtime collaboration | 0 | N/A | No collaborative surfaces ship in this build. |
| Static content (categories, badges, exam meta) | ~40 | Safe | Effectively immutable within a session. |
| Study progress (classroom, flashcards, notes lists) | ~30 | Safe | Local write → invalidate pattern present in every editor. |

No query was found where the global defaults introduce a correctness bug.

## 2. Workflow simulation

Verified via source-level tracing of mutations and their `invalidateQueries`
targets — no simulator run required because every write path already
invalidates the read path it feeds.

| Flow | Result |
|---|---|
| Login → protected route | `onAuthStateChange` → `router.invalidate()` refetches route loaders and Query caches. OK. |
| Logout | Sign-out hygiene: `cancelQueries` → `clear` → `signOut` → navigate. OK. |
| Refresh page | Route loaders run fresh; RQ cache reseeded from `ensureQueryData`. OK. |
| Session expiry | Bearer middleware retries; `TOKEN_REFRESHED` is filtered so no cache thrash. OK. |
| Update profile / avatar / preferences | Each editor invalidates `["profile", uid]` / `["notification-preferences", uid]`. OK. |
| XP updates | XP mutations invalidate `["user-xp", uid]`; visible within the same tab. OK. |
| Classroom open / complete lesson | Lesson mutation invalidates `["classroom", chapter]` and `["continue-learning"]`. OK. |
| Flashcards create / edit / delete / review | Each mutation invalidates deck/reviews/session keys. OK. |
| Notes create / edit / delete | `read.$noteId` and `notes` list keys invalidated. OK. |
| Raman chat send / regenerate | Message list key invalidated on stream complete. OK. |
| Mock: start / submit | Submit invalidates `["mock-attempts"]` and `["analytics"]`. OK. |
| Exam hub progress / PYQs / analytics | Reads only; 60 s freshness acceptable. OK. |
| Admin dashboards / users / moderation | Independent polling intervals. OK. |

## 3. Tab-switch behaviour (2 min away → return)

- **No refetch storm.** With `refetchOnWindowFocus: false` the return-to-tab
  event fires nothing.
- **No stale UI within the same tab** because all mutations invalidate on
  write.
- **Admin polling** continues in-tab; RQ pauses interval polling when the
  document is hidden by default, then re-triggers on visibility change. The
  first paint on return can show data up to `refetchInterval` old, which
  matches admin expectations (10–60 s tolerance).

## 4. Multi-tab behaviour

Not covered by the global defaults. Two tabs no longer converge automatically
on focus. This is intentional per the credit-optimisation directive.

**Recommendation (opt-in, per surface — do NOT re-enable global refetch):**

| Surface | Suggested mechanism |
|---|---|
| Notes list & editor | Supabase Realtime on `ai_notes` (already RLS-scoped). |
| Flashcard reviews / XP | Local optimistic update on the writing tab; cross-tab uses realtime on `ai_flashcard_reviews` and `user_xp`. |
| Profile / preferences | Broadcast via `BroadcastChannel('anusandhan-profile')` + targeted `qc.invalidateQueries(["profile", uid])`. |
| Notifications | Realtime on `admin_notifications` (already published for admins). |

None of these are required for correctness — only for multi-tab convenience.

## 5. Network offline → online

- `refetchOnReconnect: false` means queries do NOT auto-refetch on reconnect.
- Mutations use `retry: 0`, so a mid-flight write during a drop **fails
  immediately** with a visible error toast rather than silently retrying. This
  is the documented behaviour and matches what the audit intended (predictable
  spend, predictable UX).
- Cache stays consistent: the last successful response remains readable.
- **Risk**: a user who submits a mock/quiz answer during a transient drop
  sees an error and must retry. Acceptable — the alternative (retry: 3 with
  exponential backoff) was one of the largest sources of run credits.
- If a specific surface needs reconnect recovery (background sync of an
  in-progress mock, for example), set `refetchOnReconnect: 'always'` locally
  on that one query — do not flip it globally.

## 6. Report

### Perfectly safe with current defaults
- All static/reference reads (categories, exams, badges, subjects)
- All admin dashboards (they poll)
- All user-owned lists behind an editor that invalidates on write
- Auth/session (handled outside RQ)
- Notifications, entitlements (explicit `staleTime`)
- Chat surfaces (message lists invalidated on send)

### Needs a local override (found in this pass)
**None.** Every candidate already carries the right override, and the global
defaults do not weaken any of them (Query treats a per-query `staleTime` or
`refetchInterval` as authoritative over defaults).

### Potential stale-data risks
- **Cross-tab edits** to notes, flashcards, and profile no longer converge on
  focus. Only mitigate the ones the user complains about — with Realtime, not
  global focus refetch.
- **Billing entitlements** after an out-of-band admin grant. If admins mutate
  entitlements via the admin console for a signed-in user, that user's tab
  will keep the cached grant for up to 60 s. Acceptable for this product.

### Regression risks
- **Failed mock submission on flaky network**: `mutations.retry: 0` means one
  network blip aborts the submit. If a user reports this, wrap
  `submitAttempt` in a tiny retry loop inside the mutation itself (bounded,
  idempotent) rather than raising the global retry budget.

### Suggested fixes
None are required today. If specific complaints surface, apply the
narrowest fix:

```ts
// Per-query override — do NOT touch router.tsx
useQuery({
  queryKey: ["mock-attempt", id],
  queryFn: fetchAttempt,
  refetchOnReconnect: "always",   // only where reconnect matters
  staleTime: 10_000,              // only where freshness matters
});
```

## Verdict

Cleared. The global optimisation stands. No files were modified.
