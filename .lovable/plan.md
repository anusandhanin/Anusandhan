
# Admin Console → Operations Platform

## Current state

23 admin routes, one legacy alias, and one deep-linked `enroll-mfa` page:

```
/admin                     Overview (dashboard)
/admin-console             LEGACY → redirects to /admin
/admin/overview            "Audit Overview" (duplicate of Overview name)
/admin/observability       System health
/admin/runtime             Worker runtime
/admin/storage             Storage
/admin/diagnostics         Subsystem probes
/admin/retrieval           Vector retrieval
/admin/ocr                 OCR queue
/admin/ai-health           AI providers + cost
/admin/feedback            User feedback
/admin/pipeline            Content pipeline
/admin/studio              Editorial studio
/admin/content             Learning assets registry
/admin/pyq-ops             PYQ ops
/admin/pyq-review          PYQ review queue
/admin/roles               Roles + admins
/admin/sessions            Active sessions
/admin/auth                Auth diagnostics + audit
/admin/notifications       Notifications
/admin/referrals           Referrals
/admin/beta                Beta/waitlist/experiments
/admin/enroll-mfa          MFA enrollment (kept, deep-linked from gate)
```

Sidebar today shows 5 groups × 22 items. Target: **9 top-level destinations**, tabs handle the rest.

## Final IA — 9 destinations

```text
Dashboard    /admin
Users        /admin/users     tabs: Users | Roles | Sessions | Invitations | Audit Log
Content      /admin/content   tabs: Draft | Review | Published | OCR | Imports | Assets
Exams        /admin/exams     tabs: Exams | Syllabus | PYQs | Review | Analytics
AI           /admin/ai        tabs: Health | Models | Embeddings | Retrieval | Costs
Platform     /admin/platform  tabs: Health | Runtime | Storage | Workers | Retrieval | OCR | Feature Flags | Logs
Analytics    /admin/analytics tabs: Product | Feedback | Notifications
Community    /admin/community tabs: Overview | Referrals | Ambassadors | Campaigns | Beta
Settings     /admin/settings  tabs: Profile | MFA | Feature Flags | Danger
```

## Route consolidation map

| Old route | New destination | Disposition |
|---|---|---|
| `/admin-console` | `/admin` | delete file (301 already handled by parent, no separate alias) |
| `/admin/overview` | `/admin/users?tab=audit` | 301 redirect |
| `/admin/observability` | `/admin/platform?tab=health` | 301 |
| `/admin/runtime` | `/admin/platform?tab=runtime` | 301 |
| `/admin/storage` | `/admin/platform?tab=storage` | 301 |
| `/admin/diagnostics` | `/admin/platform?tab=health` | 301 (folded into Health) |
| `/admin/retrieval` | `/admin/ai?tab=retrieval` | 301 (canonical here; Platform tab links across) |
| `/admin/ocr` | `/admin/content?tab=ocr` | 301 |
| `/admin/ai-health` | `/admin/ai?tab=health` | 301 |
| `/admin/feedback` | `/admin/analytics?tab=feedback` | 301 |
| `/admin/notifications` | `/admin/analytics?tab=notifications` | 301 |
| `/admin/pipeline` | `/admin/content?tab=review` | 301 |
| `/admin/studio` | `/admin/content?tab=draft` | 301 |
| `/admin/pyq-ops` | `/admin/exams?tab=pyqs` | 301 |
| `/admin/pyq-review` | `/admin/exams?tab=review` | 301 |
| `/admin/roles` | `/admin/users?tab=roles` | 301 |
| `/admin/sessions` | `/admin/users?tab=sessions` | 301 |
| `/admin/auth` | `/admin/users?tab=audit` | 301 (auth diagnostics merges into audit) |
| `/admin/referrals` | `/admin/community?tab=referrals` | 301 |
| `/admin/beta` | `/admin/community?tab=beta` | 301 |
| `/admin/enroll-mfa` | `/admin/settings/mfa` | keep old path as 301 (MFA gate still deep-links; update gate to new path) |

**Nothing is deleted for capability reasons** — every existing page's UI moves into a tab component under the new destination. Redirect stubs preserve deep links for one release.

## Permissions matrix

| Destination | Student | Moderator | Admin | Super Admin |
|---|---|---|---|---|
| Dashboard | ✗ | ✓ (read) | ✓ | ✓ |
| Users → Users/Sessions/Invitations | ✗ | ✗ | ✓ | ✓ |
| Users → Roles | ✗ | ✗ | read | ✓ (mutate) |
| Users → Audit Log | ✗ | read | ✓ | ✓ |
| Content → Draft/Review/OCR/Imports/Assets | ✗ | ✓ | ✓ | ✓ |
| Content → Published | ✗ | ✓ (read) | ✓ | ✓ |
| Exams → all tabs | ✗ | ✓ (Review only) | ✓ | ✓ |
| AI → Health/Models/Embeddings/Retrieval/Costs | ✗ | ✗ | ✓ | ✓ |
| Platform → all tabs | ✗ | ✗ | ✓ | ✓ |
| Analytics → Product/Feedback | ✗ | read | ✓ | ✓ |
| Analytics → Notifications | ✗ | ✗ | ✓ | ✓ |
| Community → all tabs | ✗ | ✓ | ✓ | ✓ |
| Settings → Profile/MFA | (self) | (self) | (self) | (self) |
| Settings → Feature Flags | ✗ | ✗ | read | ✓ |
| Settings → Danger | ✗ | ✗ | ✗ | ✓ |

Enforcement stays where it is today: the `/admin` layout gates `admin`+`super_admin`; individual mutations continue to call `requireSupabaseAuth` + `has_role`. Moderator-only surfaces (audit read, content review) become a sibling `/staff` gate in a follow-up — not in scope for this refactor.

## File plan

New:
- `src/routes/_authenticated/admin.users.tsx` — layout with tab strip + `<Outlet />`
- `src/routes/_authenticated/admin.users.index.tsx` (Users)
- `src/routes/_authenticated/admin.users.roles.tsx`
- `src/routes/_authenticated/admin.users.sessions.tsx`
- `src/routes/_authenticated/admin.users.invitations.tsx` (Coming Soon panel — feature not built)
- `src/routes/_authenticated/admin.users.audit.tsx`
- `admin.content.tsx` becomes a layout; add `admin.content.{draft,review,published,ocr,imports,assets}.tsx`
- `admin.exams.tsx` layout + `{index,syllabus,pyqs,review,analytics}` tabs
- `admin.ai.tsx` layout + `{health,models,embeddings,retrieval,costs}` tabs
- `admin.platform.tsx` layout + `{health,runtime,storage,workers,retrieval,ocr,flags,logs}` tabs
- `admin.analytics.tsx` layout + `{product,feedback,notifications}` tabs
- `admin.community.tsx` layout + `{index,referrals,ambassadors,campaigns,beta}` tabs
- `admin.settings.tsx` layout + `{profile,mfa,flags,danger}` tabs
- `src/components/admin/tab-nav.tsx` — shared tab strip

Refactored (extract page bodies into components):
- Existing 21 leaf files' bodies become `src/components/admin/{destination}/{tab}-panel.tsx` and are imported by the new tab route files.

Redirected (leaf files replaced with `beforeLoad → redirect()` stubs, then deleted next release):
- `admin-console`, `admin.overview`, `admin.observability`, `admin.runtime`, `admin.storage`, `admin.diagnostics`, `admin.retrieval`, `admin.ocr`, `admin.ai-health`, `admin.feedback`, `admin.notifications`, `admin.pipeline`, `admin.studio`, `admin.pyq-ops`, `admin.pyq-review`, `admin.roles`, `admin.sessions`, `admin.auth`, `admin.referrals`, `admin.beta`

Updated:
- `src/routes/_authenticated/admin.tsx` — MFA gate redirect target flips to `/admin/settings/mfa`
- `src/components/admin/admin-shell.tsx` — sidebar rebuilt to the 9 destinations; group headers removed
- `src/components/admin/admin-command-palette.tsx` — command targets updated to new routes
- `src/routes/_authenticated/admin.index.tsx` — quick-action + health-card links updated

Coming Soon (feature not yet built — surfaced, not silently redirected):
- Users → Invitations
- Exams → Analytics (if no backend yet — will confirm during implementation)
- Settings → Feature Flags (if no backend yet — same)

## Result

- Sidebar: **22 → 9 items** (≈ 59% reduction, exceeds 30-40% target)
- Routes: 23 leaves → 9 destinations + ~30 tab leaves, but only 9 in navigation
- Zero silent redirects to unrelated pages — every legacy URL lands on the tab that owns its capability
- Zero capability loss — every page's body moves into a tab
- Explicit role matrix per destination, ready to wire per-tab guards in follow-up

## Out of scope (call out for follow-up)

- Building the `/staff` (moderator) parallel gate
- Deleting redirect stubs (kept for one release for deep links)
- Wiring per-tab role gates beyond the destination-level `admin` check
- Any visual redesign beyond the shared tab strip
