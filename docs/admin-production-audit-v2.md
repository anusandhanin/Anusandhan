# Admin Console — Production Audit v2

Last pass: consolidation, dead-route removal, permission clarity.

## Scope

Full sweep of `src/routes/_authenticated/admin.*` and `src/components/admin/*`.
Goal: keep every backend capability, remove every route that would confuse an
operator who opens it in production.

## Changes shipped

### Dead-route removal (18 files)

Every route below was a `<ComingSoonPanel />` stub with no backend and no
UX value. Deleting them stops nav from landing on "coming soon" pages.

- `admin.ai.costs.tsx`, `admin.ai.embeddings.tsx`, `admin.ai.models.tsx`
  → superseded by `admin.ai.health` (cost + provider mix already surfaced).
- `admin.content.imports.tsx`, `admin.content.published.tsx`
  → Content flows through `draft → review → assets` today.
- `admin.exams.analytics.tsx`, `admin.exams.syllabus.tsx`
  → Exam analytics live in `admin.analytics.product`; syllabus editor
    hasn't shipped and had no design.
- `admin.platform.flags.tsx`, `admin.platform.logs.tsx`,
  `admin.platform.ocr.tsx`, `admin.platform.retrieval.tsx`,
  `admin.platform.workers.tsx`
  → OCR + retrieval have canonical pages in Content and AI; workers/logs
    are covered by `admin.platform.runtime` and `admin.platform.diagnostics`;
    flags UI had no implementation.
- `admin.settings.danger.tsx`, `admin.settings.flags.tsx`,
  `admin.settings.profile.tsx`
  → No backing behaviour. Sensitive controls stay behind MFA + step-up
    inside the pages that own them.
- `admin.community.ambassadors.tsx`, `admin.community.campaigns.tsx`
  → Not part of GA scope.
- `admin.users.invitations.tsx`
  → Invitations happen inside `admin.users.roles`.

### Group-index routes → redirects only

Every group root (`/admin/{group}/`) now hard-redirects to its canonical
working child. No user ever sees a placeholder page.

| URL                    | Redirects to                    |
| ---------------------- | ------------------------------- |
| `/admin/ai`            | `/admin/ai/health`              |
| `/admin/analytics`     | `/admin/analytics/product`      |
| `/admin/community`     | `/admin/community/referrals`    |
| `/admin/content`       | `/admin/content/draft`          |
| `/admin/exams`         | `/admin/exams/pyqs`             |
| `/admin/platform`      | `/admin/platform/health`        |
| `/admin/settings`      | `/admin/settings/mfa`           |
| `/admin/users`         | `/admin/users/roles`            |

### Command palette + dashboard links

- `admin-command-palette.tsx`: removed 8 dead entries (models, embeddings,
  costs, workers, logs, flags×2, ocr-platform, retrieval-platform).
  Kept every canonical destination. Cleaned unused icon imports.
- `admin.index.tsx`: "Background jobs" KPI → `/admin/platform/runtime`;
  "Recent deployments" action → `/admin/platform/diagnostics`.
- `components/admin/ui/index.tsx` `notInstalled` state: secondary action
  now points to Platform Health instead of the removed flags page.
- Deleted the shared `components/admin/coming-soon.tsx` primitive
  (unused after cleanup).

## Final IA — 9 destinations, one canonical URL each

```
Dashboard   /admin
Users       /admin/users/roles       + sessions, audit
Content     /admin/content/draft     + review, assets, ocr
Exams       /admin/exams/pyqs        + review
AI          /admin/ai/health         + retrieval
Platform    /admin/platform/health   + runtime, storage, diagnostics
Analytics   /admin/analytics/product + feedback, notifications
Community   /admin/community/referrals + beta
Settings    /admin/settings/mfa
```

Route file count: 57 → **39** (~32% reduction), zero capability loss.

## Permissions

The `/admin` layout is the single authorization gate:

1. Requires `admin` or `super_admin` role in `user_roles`.
2. Enforces MFA `aal2` (redirect to `/admin/settings/mfa`).
3. Unauthorized users land on `/access-denied` with `from` + `required`.

| Role         | Sees admin console | Notes                                     |
| ------------ | ------------------ | ----------------------------------------- |
| student      | No                 | `/access-denied` with rationale.          |
| moderator    | No (today)         | Reviewer workflows live in-app, not here. |
| admin        | Yes                | All 9 destinations; MFA required.         |
| super_admin  | Yes + destructive  | Reserved for danger controls (per-page).  |

Every destructive mutation additionally runs through `step-up.ts` before
executing.

## Visual & experience contract

Unchanged from `docs/admin-experience-contract.md`:

```
HeroSummary → KpiGrid → Panels(Charts | Activity | Table | Logs)
```

All async surfaces use `AsyncSection` + `ErrorPresets`. Empty, loading,
and error states share primitives. No page ships bare "Loading…" text.

## Not in this pass

- Feature-flag UI: no backend contract yet; reintroduce as a real page
  when the flag service ships (planned inside Platform, super-admin only).
- Structured log viewer: same — reintroduce inside Platform → Diagnostics
  when the log sink is wired.
- Ambassador/Campaign programs: product decision pending.

If any of these ship, add them as **tabs** inside the parent destination,
not as new top-level routes.
