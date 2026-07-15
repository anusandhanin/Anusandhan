# RC1 Product Metrics

Small deliberate set. Derived from the events in
`docs/rc1-instrumentation.md`. Vanity metrics (raw pageviews, session
count without completion, "features used") are explicitly excluded.

## The seven metrics that matter

| # | Metric                                | Definition                                                                 | Target (beta → GA) |
| - | ------------------------------------- | -------------------------------------------------------------------------- | ------------------ |
| 1 | **Time to first completed session**   | signup → first `learning.session_completed`                                | median < 10 min    |
| 2 | **Session completion rate**           | `session_completed` / `session_started`                                    | ≥ 65%              |
| 3 | **Session resume rate**               | `session_resumed` / `session_abandoned` in 24h                             | ≥ 40%              |
| 4 | **Recommendation acceptance rate**    | `recommendation_clicked` / `recommendation_shown`                          | ≥ 25%              |
| 5 | **Multi-surface journey rate**        | share of study days with ≥ 2 distinct `surface_opened` values              | ≥ 50%              |
| 6 | **Weekly active learners**            | distinct users with ≥ 1 `session_started` per week                         | grows week-over-week |
| 7 | **Self-reported clarity**             | end-of-session prompt: "I knew what to do next" (1–5)                     | median ≥ 4         |

## What each metric answers

- **1 + 2** — is the first-run experience good enough?
- **3** — do students perceive a reason to come back?
- **4 + 7** — do recommendations feel trustworthy?
- **5** — has the "one product" integration worked?
- **6** — is anything real forming?

## Query shape

All metrics computed from `learning_events`. Reference query for #2:

```sql
select
  count(*) filter (where name = 'learning.session_completed') * 1.0
  / nullif(count(*) filter (where name = 'learning.session_started'), 0)
  as session_completion_rate
from learning_events
where ts_bucket >= now() - interval '7 days';
```

Do not build a new metrics table; project everything from
`learning_events`.

## Anti-metrics (do NOT optimise)

- Pageviews / route hits.
- Time-on-site.
- "Features touched" — a student touching more features is often a
  student who is lost.
- Number of recommendations shown (only accepted matters).
- Session count without completion (a stopped session is a signal,
  not a success).

## Reporting

Update `docs/rc1-product-metrics.md#current-values` weekly during
beta with a one-line snapshot per metric. Don't add charts to this
file — it stays plain text.

## Current values

_Fill in weekly during beta. Reset at every wave._

| Week | 1 median | 2   | 3   | 4   | 5   | 6 (WAL) | 7 median |
| ---- | -------: | --: | --: | --: | --: | ------: | -------: |
| W0   |        — |   — |   — |   — |   — |       — |        — |
