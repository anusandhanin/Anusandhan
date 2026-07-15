# RC1 Known Issues

Issues _known_ at RC1 tagging that do **not** block release. Each has
an owner-agnostic reproduction path and a severity. Sorted by
severity, then by student impact.

Severity legend: **S1** = blocks a learning journey · **S2** =
noticeable friction · **S3** = polish · **S4** = cosmetic.

## S2 — Noticeable

### K-1. Dashboard shows two heroes
`/dashboard` mounts `LivingHome` above the legacy `DailyMissionHero`.
Both surface a top action; on first paint the student sees two
"recommended next step" prompts.

- Repro: sign in, land on `/dashboard`.
- Workaround: pick either CTA; both lead to a valid session.
- Fix path: delete `DailyMissionHero` and fold its mission concept
  into `TodaysJourney`. Tracked in future-roadmap #F-1.

### K-2. 55 workspaces still use ad-hoc loaders / empty states
Any workspace outside the three reference migrations (Quizzes /
Flashcards / Reader) still uses `SkeletonList`, `SkeletonGrid`,
`LoadingState`, or bespoke `animate-pulse` divs.

- Repro: open e.g. `/library`, `/pyqs`, `/notes` while data loads.
- Impact: perceived quality drop between screens.
- Fix path: mechanical migration per `docs/component-duplication.md`.

### K-3. Two dead-end learning transitions
- Flashcards → Reader has no surfaced path.
- Mock → Flashcards has no surfaced path.

Both are one-line additions to the `recommend()` output; the
primitives already render them.

### K-4. Raman surface exposes internal routes
`/raman.command-center`, `/raman.memory`, `/raman.mentor-console`,
`/raman.tutor`, etc. are reachable directly. Even though the primary
`/raman` route feels unified, deep links expose the 13-route
architecture.

- Repro: click any deep link into a raman.* satellite.
- Fix path: nav merge per `docs/navigation-audit.md#raman-13-routes--3`.

### K-5. "AI" leaks into student vocabulary
The `ai.*` route namespace, "AI Notes", "AI-powered", "Generate"
button labels. Contradicts the mentor voice.

- Repro: open `/ai/notes`, read any Generate button.
- Fix path: copy-only PR (Phase 6 of the audit).

## S3 — Polish

### K-6. Card radii inconsistent
Legacy `rounded-3xl` on quiz/flashcards cards vs `rounded-2xl` on the
primitives. Coexists cleanly but is visible when scrolled together.

### K-7. Padding inconsistent
`p-4`, `p-5 sm:p-6`, `p-6`, `p-8` all present. Canonical is
`p-5 sm:p-6`.

### K-8. Icon sizing mixed
`size-4`, `h-4 w-4`, `w-4 h-4` coexist. Standardise on Tailwind's
`size-*`.

### K-9. Contrast on `text-muted-foreground/50`
Appears in several dashboard tiles. Fails WCAG AA on `bg-card`.

- Repro: DevTools contrast check on dashboard sub-headers.
- Fix path: drop the `/50` opacity; use plain
  `text-muted-foreground`.

### K-10. Reader viewer floating toolbar overlaps checkpoint chip
< 400px viewport only.

### K-11. Quiz player chrome is too dense
7 controls in the header (timer, score, index, exit, pause, hint,
bookmark). Target is 3.

### K-12. Empty states without CTAs
`bookmarks`, `mistake-book`, `certificates` render `EmptyState`
without a primary action.

- Fix path: migrate to `ContextualEmpty`, add a CTA that surfaces the
  workflow that _earns_ the empty item.

## S4 — Cosmetic

### K-13. Two mock-test dashboards
`ai.mock-tests` and `mock-tests/studio/dashboard` both claim the
mock-test home role. First-time students may find either.

### K-14. `home/hero-scene.tsx` 3D canvas loads for authenticated users
Never seen after first paint; wasted download.

### K-15. Analytics cluster (7 routes) render the same graph five ways
`analytics`, `performance`, `progress`, `weekly-report`, `journey`,
`timeline`, `learning-map`, `knowledge-graph` — merge target.

## Non-issues (recorded to prevent re-filing)

- `LivingHome` and legacy `DailyMissionHero` intentionally coexist for
  one release cycle (see K-1). Deleting either before parity is
  observed would violate the "additive only" RC1 invariant.
- `EmptyState` from `components/ui/state.tsx` is kept as a thin
  compatibility surface — deleting it before all 55 call sites migrate
  would break unmigrated screens.
- Marketing heroes (`components/home/hero.tsx`,
  `components/marketing/hero.tsx`) are outside the primitives kit by
  design; different audience.
