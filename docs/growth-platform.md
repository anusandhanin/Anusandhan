# Growth & Community Platform — Architecture & Operations

Internal reference for the P23 / P23.1 / P23.2 stack. Additive to the core
Anusandhan app; every module here can be disabled without breaking the rest
of the product.

## Modules

| Layer              | Location                                              | Purpose                                                       |
| ------------------ | ----------------------------------------------------- | ------------------------------------------------------------- |
| Referral engines   | `src/integrations/referrals/`                         | Pure logic: codes, attribution, qualification, rewards, fraud |
| Season & campaigns | `src/integrations/referrals/season-engine.ts`         | Config-driven active-season resolution + multipliers          |
| Community          | `src/integrations/referrals/community-engine.ts`      | Institution/cohort assignment and leaderboards                |
| Raman bridge       | `src/integrations/referrals/raman-integration.ts`     | Referral insights → `raman_user_memory` (dedup by token)      |
| Notifications      | `src/integrations/referrals/growth-notifications.ts`  | Growth events → `NotifyInput` with deterministic `groupKey`   |
| Analytics          | `src/integrations/analytics/growth-events.ts`         | Provider-agnostic event bus + 18 event constants              |
| Observability      | `src/integrations/observability/growth-logger.ts`     | Structured JSON logs, correlation IDs, redaction              |
| Server fns         | `src/lib/*.functions.ts`                              | RPC entry points (`referrals`, `community`, `attribution`, …) |
| UI                 | `src/routes/_authenticated/{community,referrals,…}`   | User-facing surfaces                                          |
| Admin              | `src/routes/_authenticated/admin.referrals.tsx`       | Tabbed operator console                                       |
| Cron               | `src/routes/api/public/hooks/*-tick.ts`               | Idempotent maintenance hooks                                  |

## Referral lifecycle

```text
share → landing → attribution → signup → qualification → reward
                                     ↓
                               ambassador progression
                                     ↓
                    raman memory + notifications + analytics
```

Every step is idempotent: repeated inputs (duplicate webhooks, cron reruns,
retries) do not double-grant rewards, duplicate notifications, or write
duplicate memory rows. Deduplication uses:

- `referral_attributions` unique `(visitor_id, referral_code)`
- `referral_rewards` unique `(user_id, kind, source_id)`
- `raman_user_memory` token-based dedup in `raman-integration.ts`
- `notification` `groupKey` per event class

## Campaign lifecycle

Seasons are declared in `season-engine.ts` config. `resolveActiveSeasons(now)`
returns active windows; multipliers apply at reward time only, never
retroactively. Rollover is time-based — no manual toggle required.

## Community lifecycle

Membership is derived from `student_profile` (institution/state) on first
touch and persisted in `community_memberships`. Leaderboards read from
`leaderboard_snapshots`, refreshed by the leaderboard cron.

## Reward lifecycle

`reward-engine.ts` is the single grant path. Callers pass a `source_id`
(referral event, campaign id, achievement id). The unique constraint above
provides retry safety — the server function returns the existing reward if
the same `(user, kind, source_id)` is submitted again.

## Raman integration

`syncGrowthInsights` (server fn) plans fresh insights, filters against
existing memory tokens, persists the delta, and fans out notifications +
analytics. Safe to invoke on every user session; a no-op when nothing new
is available.

## Observability

Use `createGrowthLogger(flow, correlationId?)` at the top of any
server-side flow and pass `logger.correlationId` through to downstream
calls (notifications, analytics emission, DB writes). The logger emits one
JSON line per event with `flow`, `event`, `correlationId`, `userId`,
`data`, and a serialized `error`. Sensitive keys (`password`, `token`,
`authorization`, `secret`, …) are redacted automatically.

Recommended event names:

- `referral.*` — `invite.created`, `attribution.recorded`, `qualified`, `reward.granted`
- `campaign.*` — `season.resolved`, `multiplier.applied`
- `reward.*` — `granted`, `retry.skipped`, `failed`
- `notification.*` — `enqueued`, `dispatched`, `dedup.skipped`
- `raman.*` — `sync.planned`, `memory.written`, `sync.skipped`
- `community.*` — `membership.assigned`, `leaderboard.snapshot`
- `cron.*` — `tick.started`, `tick.completed`, `tick.failed`

## Error handling

Server functions return typed fallbacks for recoverable failures
(`{ data: [], error: "unavailable" }`) and throw for programmer errors.
Public webhook + cron routes always return 200 with `{ ok, retried }` when
the failure is upstream, so pg_cron does not thrash — the operator sees
the failure in the structured logs, not in a broken schedule.

## Security posture

- All `public.*` tables ship with GRANT + RLS in the migration that creates
  them. `user_roles` + `has_role()` gate admin surfaces.
- Cron and webhook routes verify the Supabase `apikey` header (or a
  provider signature) before touching `supabaseAdmin`.
- No client bundle imports `client.server`; admin loads are inside handler
  bodies (`await import(...)`).
- Growth logger redacts credential-shaped keys before emission.

## Extension points

- Add a new referral reward: extend `RewardKind` in
  `reward-engine.ts`, add a grant handler, and surface it in
  `growth-notifications.ts`.
- Add a new Raman insight: add a builder in `raman-adapter.ts`, register
  it in `planGrowthInsights`, and add a memory-token in
  `raman-integration.ts`.
- Add a new admin tab: append a `<TabsTrigger>` in
  `admin.referrals.tsx` and a `<TabsContent>` block; wire a fetcher and
  keep loading/empty/error states.

## Operational runbook

1. Cron failing → search logs for `flow="cron"` with `level="error"`;
   correlation IDs group the whole tick.
2. Reward not granted → check `referral_rewards` for a matching
   `(user_id, kind, source_id)`; if present the grant was idempotently
   skipped.
3. Duplicate notifications → confirm `groupKey` on the event; if empty,
   fix the emitter in `growth-notifications.ts`.
4. Missing Raman insight → run `syncGrowthInsights`; look for
   `raman.sync.skipped` with the reason token.
