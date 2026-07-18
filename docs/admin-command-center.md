# Admin Command Center

The `/admin` dashboard is now the operational homepage — the place that
answers three questions on load, without the admin having to search:

1. **What is happening right now?** (Platform Health + Live Metrics)
2. **What needs my attention?** (Needs Attention queue)
3. **What should I do next?** (Quick Actions + Smart Insights)

## Layout

The dashboard follows the canonical information hierarchy:

```
Greeting hero (personalized, contextual)
        ↓
Needs attention (severity-ranked, live)
        ↓
Platform health (10 services, at-a-glance)
        ↓
Live metrics (6 counters, refreshed every 30s)
        ↓
Quick actions   ┃  Live activity feed
Smart insights  ┃  Recent deployments
AI operations   ┃  Keyboard shortcuts
```

Every section owns its own load, error, and empty state via `AsyncSection`.
No section ever blocks a sibling.

## The signals engine

`src/lib/admin-ops/signals.ts` is the source of truth for the intelligence
layer. Every dashboard surface is driven by one of these hooks:

| Hook                  | Powers                       | Source of truth                                                        |
| --------------------- | ---------------------------- | ---------------------------------------------------------------------- |
| `useAttentionQueue`   | Needs attention              | `content_documents`, `content_extracted_items`, `content_ingestion_jobs`, `ai_response_ratings`, `admin_security_events` |
| `usePlatformHealth`   | Platform health grid         | `agent_jobs`, `content_ingestion_jobs`, `notification_ingestion_runs`, `ai_response_ratings`, `profiles` |
| `useLiveMetrics`      | Live metric strip            | `learning_sessions`, `content_documents`, `ai_response_ratings`, `content_ingestion_jobs`, `content_review_events`, `agent_jobs` |
| `useSmartInsights`    | Plain-English insights       | `content_review_events`, `learning_sessions`, `ai_response_ratings`    |
| `useActivityFeed`     | Live activity timeline       | `admin_security_events`, `content_review_events`, `content_ingestion_jobs` |

### Ground rules

- **Nothing is fabricated.** Every alert, health status, insight, and event
  is derived from a real row. When a signal has no first-class source yet,
  the health card falls back to `not_configured` / "Idle" — never `healthy`.
- **Everything is action-oriented.** Each attention row includes a verb
  ("Review", "Investigate", "Audit") and a deep link that resolves it.
- **All-clear is a state.** When the queue is empty the dashboard renders
  a calm confirmation ("Nothing needs you right now"), not a gap.

## Primitives added

`src/components/admin/ui/index.tsx` gained four command-center primitives:

- `HealthCard` — service status tile with animated healthy pulse.
- `AttentionRow` — severity-tinted row with quick action.
- `InsightCard` — plain-English narrative with trend arrow.
- `LiveMetric` — 3xl animated counter with hint copy.

All existing primitives (`Panel`, `AsyncSection`, `ErrorPresets`, `LiveDot`,
`CountUp`, `MiniSparkline`, `EmptyState`) remain the contract for every
downstream admin page. Reuse them; do not fork.

## Command palette

`⌘K` now opens with an **Actions** group at the top — verb-first entries
(Upload, Restart worker, Invite admin, Run diagnostics) — followed by
top-level destinations, then per-area entity search. This makes the palette
the fastest way to _do_, not just navigate.

## Extending the dashboard

Adding a new operational signal:

1. Add a hook to `src/lib/admin-ops/signals.ts` that returns typed rows.
2. Wire it into `admin.index.tsx` inside an `AsyncSection`.
3. If the visual belongs in the reusable set, add a primitive to
   `src/components/admin/ui/index.tsx` — never inline it in the route.

Adding a new page? **Don't.** The 9-destination IA is the contract. Grow
inside existing destinations via tabs, not top-level routes.
