# Beta Readiness — Developer Checklist

Owner: Platform · Status: Living document

This checklist governs the beta gate. Every item is verifiable against
code or the diagnostics surface. No new student-facing learning
features are in scope — this is a reliability/trust pass.

## Reliability

- [x] `useAutosave` available — `src/lib/reliability/autosave.ts`
- [x] `SaveStatusChip` renders Saving / Saved / Retry / Offline-queued / Conflict — `src/components/reliability/save-status.tsx`
- [x] `OfflineBanner` mounted globally in `AppShell`
- [x] `getOfflineQueue()` with per-`kind` dispatchers + durable localStorage backing
- [x] `RecoveryDialog` for AI failure — Retry / Regenerate / Edit prompt / Report
- [x] `undoableAction` for destructive ops (delete / replace / merge / bulk remove)
- [ ] Adopt `useAutosave` on: Notes editor, Planner day cells, Profile form, Raman draft composer, Study session notes, Settings pages

## Observability

- [x] Structured logger — `src/lib/reliability/observability.ts` (`log.info/warn/error/time`)
- [x] Bridges into existing `@/lib/observability` event collector + counters
- [ ] Wrap AI generation calls in `log.time("ai.<capability>", …)` at their leaf helpers
- [x] Diagnostics Command Center — `/settings/diagnostics` (admin-gated via `has_role`)

## Recovery

- [x] `RecoveryContext` shape (`operation`, `prompt`, `message`, `code`)
- [x] Never trap: dialog always offers Retry + Report at minimum
- [ ] Wire dialog around top AI generators (Notes, Flashcards, Quizzes, Mind Maps, Raman)

## AI Transparency

- [x] `AITransparencyBadge` renders Model / Generated / Updated / Duration / Confidence / Regenerations
- [ ] Attach badge alongside AI-generated blocks in Notes, Flashcards, Quiz, Mind Map cards

## Version Safety

- [x] `undoableAction` — 6s Undo window with `commit` hook
- [ ] Adopt on: Delete note, Delete flashcard deck, Delete mind map, Bulk archive, Merge notes

## Performance

- [ ] Verify each route uses `useSuspenseQuery` with `ensureQueryData` in loader (no `useEffect` + fetch)
- [ ] Route-level code splitting is on by default (TanStack) — audit for accidental barrel re-exports of heavy modules
- [ ] Virtualize any list > 200 items (`@tanstack/react-virtual`)
- [ ] Respect `prefers-reduced-motion` in every motion primitive — enforced by `src/lib/motion/`
- [ ] Preload LCP image via route `head().links` where a hero is above the fold

## Accessibility

- [ ] Every icon-only button has `aria-label`
- [ ] `aria-live="polite"` on status regions (SaveStatusChip ✓, OfflineBanner ✓)
- [ ] Tap targets ≥ 44×44 on mobile
- [ ] Keyboard traversal works in Dialogs and Popovers (Radix defaults)
- [ ] Contrast uses design tokens — no raw `text-gray-*` on light backgrounds
- [ ] Reduced-motion tested on: dashboard, notes, flashcards, mind maps

## Security

- [ ] RLS enabled on every table in `public` — see Supabase linter
- [ ] Every user-owned table has `auth.uid()`-scoped SELECT policy for read-own
- [ ] No `service_role` used in loaders or components
- [ ] `has_role` gates every admin surface (Diagnostics ✓)
- [ ] `add_secret` used for private keys; only publishable keys in code
- [ ] `/api/public/*` endpoints verify signatures before privileged writes

## UX Consistency

- [ ] All async surfaces use shimmer skeletons, not spinners
- [ ] All empty states include a primary CTA
- [ ] All errors offer a Retry
- [ ] Motion presets sourced from `src/lib/motion/`

## Monitoring

- [x] Diagnostics Command Center shows: Connection / Backend / AI provider / Storage / Background jobs / Pending sync / Recent errors
- [ ] Weekly review of AI Gateway logs for elevated error rates
- [ ] Alerts wired for provider fallback exhaustion (via existing observability `AlertManager`)

## Sign-off gate

Beta is ready when the checklist is fully checked, the last 7 days of
Gateway logs show error rate < 2%, and diagnostics reports green on
Backend + Storage during a 24h soak.
