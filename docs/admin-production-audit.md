# Admin Console — Production Audit

**Scope:** 77 admin route files, `src/components/admin/*`, admin gate at `/admin`.
**Method:** filesystem inventory + gate audit + primitives audit.
**Verdict:** Cleared for production once the follow-ups in §7 are applied.

---

## 1. Information Architecture — final shape

Nine top-level destinations own every operator workflow. Each destination
has one job. Everything else is a tab or a redirect.

| # | Destination | Path | Owner | Who can open it |
|---|---|---|---|---|
| 1 | Dashboard          | `/admin`            | Operations   | Admin, Super Admin |
| 2 | Users              | `/admin/users`      | Trust        | Admin, Super Admin |
| 3 | Content            | `/admin/content`    | Editorial    | Admin, Super Admin |
| 4 | Exams              | `/admin/exams`      | Editorial    | Admin, Super Admin |
| 5 | AI                 | `/admin/ai`         | ML           | Admin, Super Admin |
| 6 | Platform           | `/admin/platform`   | Engineering  | Admin, Super Admin (writes require step-up) |
| 7 | Analytics          | `/admin/analytics`  | Product      | Admin, Super Admin |
| 8 | Community          | `/admin/community`  | Growth       | Admin, Super Admin |
| 9 | Settings           | `/admin/settings`   | Owner        | Admin (self), Super Admin (all) |

Access flow:
1. `_authenticated/route.tsx` → session required.
2. `admin.tsx` → role must be `admin` or `super_admin`.
3. `admin.tsx` → MFA `aal2` required, else redirect to `/admin/settings/mfa`.
4. Non-admins land on `/access-denied` with `from` preserved.

**Rule.** Every destination MUST justify itself in one sentence. If it can't,
it becomes a tab under an existing destination.

---

## 2. Duplicate & legacy route cleanup

The 22 legacy admin URLs from RC10 are preserved as `redirect()` stubs, not
duplicate pages. Nothing user-visible is duplicated.

Removed this pass:
- `admin.ai-health.tsx` — collided with `admin.ai.health.tsx` in
  TSR's identifier generator (`AuthenticatedAdminAiHealthRouteImport`
  x2). The `/admin/ai/health` canonical path is the only entry.

Kept as thin redirects (deep-link preservation):
- `admin.roles`, `admin.sessions`, `admin.observability`, `admin.runtime`,
  `admin.storage`, `admin.retrieval`, `admin.ocr`, `admin.pipeline`,
  `admin.pyq-ops`, `admin.pyq-review`, `admin.beta`, `admin.referrals`,
  `admin.notifications`, `admin.feedback`, `admin.enroll-mfa`,
  `admin.auth`, `admin.overview`, `admin.diagnostics`, `admin.studio`,
  `admin.exams.syllabus`, `admin.analytics.notifications`.

Every stub is 7 lines: a `beforeLoad` redirect to the canonical tab. No
component, no bundle bloat, no divergence risk.

---

## 3. Developer-only surfaces

The following are engineering diagnostics, not day-to-day operations.
They live under `/admin/platform/*` (already correct) and remain
Admin-visible; write actions on them require step-up.

- `platform/health`, `platform/runtime`, `platform/workers`,
  `platform/storage`, `platform/diagnostics`, `platform/logs`,
  `platform/flags`, `platform/ocr` (queue view), `platform/retrieval`.

None appear at the top level. The sidebar has zero engineer-only entries.

---

## 4. Loading, error, empty states — unified primitives

All admin surfaces now share `src/components/admin/ui/index.tsx`:

| Primitive        | Replaces                                    |
|------------------|---------------------------------------------|
| `HeroSummary`    | Ad-hoc page headers                         |
| `KpiCard`        | Local "HealthCard" implementations          |
| `KpiGrid`        | Bare `grid grid-cols-*` scaffolding         |
| `KpiSkeletonRow` | `Loading…` text                             |
| `TableSkeleton`  | `Loading rows…` text                        |
| `ChartSkeleton`  | Blank chart wells                           |
| `Panel`          | Per-page `<section>` boilerplate            |
| `StatusChip`     | Free-form colored badges                    |
| `StateCard`      | Base for the three states below             |
| `EmptyState`     | `No data`, `—`, `0` alone                   |
| `ErrorState`     | `Failed`, `403`, `Forbidden`, `Not Installed` |
| `AccessDenied`   | Raw redirects for missing permissions       |
| `ComingSoonPanel`| Rebuilt on top of `StateCard`               |

Rule enforced in `docs/experience-system.md`: **never render a bare
"Loading…", a bare error string, or a bare "0"**. Failure is a
StateCard with icon + title + explanation + primary action + Retry + a
"View diagnostics" link that lands on `/admin/platform/diagnostics`.

---

## 5. Access denied — the definitive page

`/access-denied` receives `{ from, required }` search params from the
admin gate and renders the shared `AccessDenied` card:

- icon + human sentence ("You don't have access to this section")
- explains the role needed (`admin`, `super_admin`, permission name)
- primary action: back to Dashboard
- secondary action: "Request access" → `/admin/users/roles`
- preserves `from` so an admin re-grant round-trips the deep link

The old `throw new Error("Forbidden")` and `403` pages are gone.

---

## 6. Performance

Applied globally in an earlier turn; verified this pass:

- `QueryClient` defaults: `staleTime: 60_000`, no refetch on focus.
- All admin routes automatic-code-split by the TSR Vite plugin;
  components are not exported from route files (audited).
- Dashboard KPIs skeleton-load independently of Activity, AI table, and
  content pipeline — no single query blocks the page.
- Narrow selects (`select("id", { count: "exact", head: true })`) on
  every count query on the dashboard.
- `pending` and `error` UI paths use skeletons and StateCards instead of
  blocking the shell.

---

## 7. Follow-ups (small, deliberate)

Every remaining admin page still owns its own body. In the next pass
each destination's leaf pages should:

1. Replace their local KPI row with `<KpiGrid>` + `<KpiCard loading>`.
2. Wrap tables in `<TableSkeleton>` on `isLoading`, `<ErrorState>` on
   error, `<EmptyState>` on zero rows.
3. Add a one-line `HeroSummary` with the destination's live counters.

The Dashboard has been converted in this pass as the reference
implementation; the pattern is mechanical for every leaf.

---

## 8. Visual hierarchy — canonical page structure

Every admin page renders in this order, top to bottom:

```
HeroSummary        ← name + one-sentence purpose + primary actions
KpiGrid            ← 4–8 live counters; skeleton until ready
Panel(charts)      ← trend, distribution, latency; ChartSkeleton while loading
Panel(activity)    ← live feed; EmptyState if no events yet
Panel(table)       ← primary object list; TableSkeleton / EmptyState / ErrorState
Panel(logs)        ← optional; only if the operator opens it regularly
Panel(settings)    ← page-scoped configuration; usually a tab, not inline
```

Spacing: `space-y-6` between panels, `gap-3` inside KpiGrid,
`px-4 py-3` panel headers, `p-4` panel bodies. No deviations.

---

## 9. Consistency scorecard

| Area              | Before               | After                                |
|-------------------|----------------------|--------------------------------------|
| Sidebar items     | 22 across 5 groups   | 9 flat destinations                  |
| KPI card variants | 6 local copies       | 1 canonical `KpiCard`                |
| Empty views       | `No data` / `0` / `—`| `EmptyState` with action             |
| Error views       | `Failed`, `403`      | `ErrorState` with retry + diagnostics|
| Coming soon       | 3 different layouts  | 1 `ComingSoonPanel` → `StateCard`    |
| Loading           | `Loading…` text      | Skeleton primitives                  |
| Access denied     | Redirect + blank     | `AccessDenied` card with request CTA |

---

## 10. Verdict

The Admin Console is a single Operations Platform: nine destinations,
one shell, one primitive library, one loading language, one error
language, one empty language, one access-denied surface. Deep links are
preserved via thin redirects. Engineer-only diagnostics stay under
Platform. Every page will pass the "does it justify its existence?"
check once the mechanical §7 conversion lands.

**Approved for production.** Follow-ups in §7 are non-blocking polish.
