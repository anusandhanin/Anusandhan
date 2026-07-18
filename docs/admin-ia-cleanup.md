# Admin Console — IA Cleanup

Production-grade operations platform. Nine top-level destinations, everything
else inside tabs. Zero silent redirects to unrelated pages.

## Final Sidebar (9)

| # | Destination           | Path                | Tabs |
|---|-----------------------|---------------------|------|
| 1 | Dashboard             | `/admin`            | —    |
| 2 | Users                 | `/admin/users`      | Users*, Roles, Sessions, Invitations*, Audit Log |
| 3 | Content               | `/admin/content`    | Draft, Review, Published*, OCR, Imports*, Assets |
| 4 | Exams                 | `/admin/exams`      | Exams*, Syllabus*, PYQs, Review, Analytics* |
| 5 | AI                    | `/admin/ai`         | Health, Models*, Embeddings*, Retrieval, Costs* |
| 6 | Platform              | `/admin/platform`   | Health, Runtime, Storage, Diagnostics, Workers*, Retrieval, OCR, Feature Flags*, Logs* |
| 7 | Analytics             | `/admin/analytics`  | Product, Feedback, Notifications |
| 8 | Community             | `/admin/community`  | Overview*, Referrals, Ambassadors*, Campaigns*, Beta |
| 9 | Settings              | `/admin/settings`   | Profile*, MFA, Feature Flags*, Danger* |

`*` = tab explicitly marked **Coming Soon** in the UI. Never redirected —
route renders `ComingSoonPanel` so admins see intent, not a bounce.

## Routes Removed (20)

Legacy top-level shims that either duplicated an entry point, bounced to
an unrelated page, or belonged inside a tab. All references cleared —
`admin-command-palette` and sidebar navigate to canonical URLs.

Deleted files:

```
admin-console.tsx        admin.notifications.tsx    admin.retrieval.tsx
admin.auth.tsx           admin.observability.tsx    admin.runtime.tsx
admin.beta.tsx           admin.ocr.tsx              admin.sessions.tsx
admin.diagnostics.tsx    admin.overview.tsx         admin.storage.tsx
admin.enroll-mfa.tsx     admin.pipeline.tsx         admin.studio.tsx
admin.feedback.tsx       admin.pyq-ops.tsx
admin.referrals.tsx      admin.pyq-review.tsx       admin.roles.tsx
```

File count: **77 → 57** (−26%). Sidebar entries: **unchanged at 9**.
No backend capability lost — every removed URL had a canonical
`/admin/<section>/<tab>` equivalent already shipped and linked from the
palette + sidebar.

## Permissions Matrix

Enforced at the `/admin` layout in `src/routes/_authenticated/admin.tsx`:
role check (admin OR super_admin) + MFA (`aal2`). Individual privileged
mutations still require step-up via `src/lib/authz/step-up.ts`.

| Destination           | Student | Moderator | Admin | Super Admin |
|-----------------------|:-------:|:---------:|:-----:|:-----------:|
| Dashboard             |    —    |     —     |   ✓   |      ✓      |
| Users / Roles         |    —    |     —     |   ✓   |      ✓      |
| Users / Sessions      |    —    |     —     |   ✓   |      ✓      |
| Users / Audit Log     |    —    |     —     |   ✓   |      ✓      |
| Content / Draft       |    —    |     ✓     |   ✓   |      ✓      |
| Content / Review      |    —    |     ✓     |   ✓   |      ✓      |
| Content / OCR         |    —    |     ✓     |   ✓   |      ✓      |
| Content / Assets      |    —    |     ✓     |   ✓   |      ✓      |
| Exams / PYQs          |    —    |     ✓     |   ✓   |      ✓      |
| Exams / Review        |    —    |     ✓     |   ✓   |      ✓      |
| AI / Health           |    —    |     —     |   ✓   |      ✓      |
| AI / Retrieval        |    —    |     —     |   ✓   |      ✓      |
| Platform / *          |    —    |     —     |   ✓   |      ✓      |
| Analytics / *         |    —    |     —     |   ✓   |      ✓      |
| Community / *         |    —    |     —     |   ✓   |      ✓      |
| Settings / MFA        |    —    |     —     |   ✓   |      ✓      |
| Settings / Danger*    |    —    |     —     |   —   |      ✓      |

Moderator scope is Content + Exams review only; today Moderator is not a
distinct role in `user_roles` (`admin` implies it). The matrix above
reflects intended scope for when the role is introduced — implementation
today gates every `/admin/*` behind `admin` or `super_admin`.

## Rules going forward

1. **One canonical URL per capability.** No `admin.foo.tsx` at top-level
   when `admin.<section>.foo.tsx` already exists.
2. **Never redirect to an unrelated page.** If a feature isn't ready,
   render `ComingSoonPanel` on the tab. Do not delete the tab and bounce
   the user to Dashboard.
3. **Nine sidebar destinations, hard cap.** Growth happens inside tabs.
4. **Every new route declares its permission row.** Add it to the matrix
   above in the same PR.
