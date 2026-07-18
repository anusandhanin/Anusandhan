# Admin Operations Platform — Experience Contract

Every admin page renders through the primitives in
`src/components/admin/ui/index.tsx`. No exceptions. This is what turns a
collection of pages into a living operations platform.

## Loading — never "Loading…"

Wrap every fetching section in `AsyncSection`. It picks the right state
(skeleton / error preset / empty / data) so the user never waits on a
sibling section.

```tsx
<AsyncSection
  query={q}                 // { data, isLoading, isError, refetch }
  skeleton={<KpiSkeletonRow count={4} />}
  errorTitle="Provider metrics unavailable"
  diagnostics="ai-providers"
>
  {(rows) => <ProviderTable rows={rows} />}
</AsyncSection>
```

Skeleton primitives: `KpiSkeletonRow`, `TableSkeleton`, `ChartSkeleton`.
Never render a bare "Loading…" string anywhere under `/admin/*`.

## Errors — one system, seven variants

Never expose raw backend errors, HTTP codes, or `Failed` strings. Use
`ErrorPresets`:

| Preset             | When                                                            |
| ------------------ | --------------------------------------------------------------- |
| `unavailable`      | Endpoint didn't respond (transient).                            |
| `authExpired`      | Session gone — needs re-auth.                                   |
| `missingPermission`| Caller lacks the role.                                          |
| `serviceOffline`   | Whole service is down (retry + Platform → Health).              |
| `notInstalled`     | Capability exists but not enabled in this workspace.            |
| `configMissing`    | A required env / secret / setting is empty.                     |
| `timeout`          | Request exceeded budget.                                        |

Every variant has icon + title + human explanation + primary action +
"View diagnostics" secondary + a stable diagnostic string (endpoint,
key). No stack traces surface to admins.

## Empty states — never a bare "0"

`EmptyState` requires a title AND either a description or a primary
action. Explain **why** it's empty, **what** the feature does, and
**how** to get started.

```tsx
<EmptyState
  title="No OCR jobs yet"
  description="Upload your first NCERT PDF to begin. Jobs stream results here as they finish."
  primaryAction={{ label: "Upload PDF", to: "/admin/content/ocr" }}
/>
```

## Hero Summary — every page

Every admin page starts with `HeroSummary` + a `KpiGrid` of live counters
relevant to that surface (OCR: jobs / accuracy / queue / failures; Platform:
CPU / memory / workers / storage; Retrieval: vectors / latency / cache;
etc.). KPIs render before tables. Each `KpiCard` has its own `loading`
prop so it skeleton-shims independently.

## Micro-interactions

Ambient life, never distracting:

- **`CountUp`** — animates KPI numbers with cubic-easing over ~700ms.
  Respects `prefers-reduced-motion` (snaps to final value).
- **`LiveDot`** — pulsing emerald dot for streaming panel headers.
- **`MiniSparkline`** — pure SVG line chart, no chart lib, tone-aware.
- Hover elevation on interactive cards: `hover:-translate-y-px
  hover:shadow-sm`.
- Activity feed rows fade-in-up with a 30ms per-row stagger.

## Global search — one bar, everything

`AdminCommandPalette` (⌘K) indexes:

- Every top-level destination (Dashboard, Users, Content, Exams, AI,
  Platform, Analytics, Community, Settings).
- Every tab under each destination.
- Cross-cutting entities: Users, Content, Exams, Questions, Concepts,
  Jobs, Logs, Sessions, Audit, Models, Feature Flags.

Add a route → add an `ENTRIES` row with `group`, `label`, `to`, `icon`,
and optional `keywords` (comma-free tokens). Missing entry = missing
capability, not a broken palette.

## Operations Center dashboard

`/admin` composes 8 hero KPIs (Platform, Users online, Total users,
Attempts 24h, Security, AI success, Jobs, Pending reviews) plus:

- Quick actions
- Content pipeline (with sparklines per stage)
- AI operations table (independent loader)
- System alerts (empty state until an incident opens)
- Live admin activity (filterable)
- Recent deployments
- Keyboard shortcuts

Each panel loads and errors independently. A failing table never blanks
the page.

## Adoption checklist for a new admin page

1. `AdminShell title=… description=…` at the top.
2. `HeroSummary` + `KpiGrid` of live counters via `AsyncSection`.
3. Content sections wrapped in `AsyncSection` — never raw `isLoading`.
4. Every error path uses an `ErrorPresets.*` variant.
5. Every empty branch uses `EmptyState` with a primary action.
6. New route → new palette entry in `admin-command-palette.tsx`.
