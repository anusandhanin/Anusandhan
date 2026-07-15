# Anusandhan 1.0 — Release Checklist

Seeded from the Wave 1 audit. Each gate has an owning wave and a measurable target.

Legend: `[ ]` open · `[~]` in progress · `[x]` done · `[!]` blocker

## Gate 1 — Clean typecheck

- [ ] `bunx tsgo` passes with 0 errors across `src/`.
- [ ] No `@ts-ignore` / `@ts-expect-error` added during Waves 2–4.

## Gate 2 — Zero critical runtime errors

- [ ] Preview boots without console errors on: `/`, `/dashboard`, `/classroom`, `/profile`, `/exam-hub`, `/raman`.
- [ ] No unhandled promise rejections in `read_runtime_errors`.

## Gate 3 — No duplicate shared primitives

Owning wave: 2–3. Baseline from `duplicates.md`.

- [ ] `ThemedEmptyState` used in ≥ 25 files (baseline 1).
- [ ] `ThemedLoader` used in ≥ 15 files (baseline 1).
- [ ] `UniversalContextBar` used in ≥ 8 workspace routes (baseline 1).
- [ ] `SectionHeader` primitive shipped and adopted in ≥ 15 routes.
- [ ] `StatTile` (or `AppMetricCard`) used in every metrics surface.
- [ ] `<ErrorState>` shipped and used in every route with a `catch` block that renders UI.

## Gate 4 — Consistent design-system usage

Owning wave: 3. Baseline: 104 files with hardcoded colors.

- [ ] Files with hardcoded colors reduced to ≤ 15 (chrome + marketing only).
- [ ] No `text-white` / `text-black` / `text-gray-N` / `bg-gray-N` in authenticated routes.
- [ ] Every `bg-[#…]` replaced by semantic token or design gradient.

## Gate 5 — Responsive layouts verified

Owning wave: 4 mobile pass.

- [ ] Every authenticated route rendered at 375px without horizontal scroll.
- [ ] `h-screen` occurrences = 0 (baseline 3).
- [ ] Multi-item header rows follow the grid + `min-w-0` + `shrink-0` pattern.
- [ ] Bottom nav clears 44×44 tap targets.

## Gate 6 — Accessibility audit

- [ ] Every `size="icon"` `<Button>` has `aria-label` (baseline: 10 files to check).
- [ ] Single `<main>` per route.
- [ ] Heading order (h1 → h2 → h3) validated on key routes.
- [ ] Focus-visible rings on all interactive elements.
- [ ] Reduced-motion respects `prefers-reduced-motion` via shared motion tokens.
- [ ] Color contrast passes AA on primary surfaces.

## Gate 7 — Performance targets met

- [ ] `React.memo` on: `LivingActivityTicker`, `AmbientAtmosphere`, `LearningCompass`.
- [ ] Heavy panels (charts, 3D canvases) lazy-loaded via `React.lazy`.
- [ ] React-Query keys deduped — no two hooks fetching the same data with different keys.
- [ ] Dead unused imports removed.

## Gate 8 — Error states tested

- [ ] Offline banner appears when `navigator.onLine === false`.
- [ ] AI provider timeout renders `<ErrorState kind="ai" />` with retry.
- [ ] Expired session redirects to `/auth` with intent preserved.
- [ ] Permission errors show actionable message.

## Gate 9 — Empty states reviewed

- [ ] Every list/grid has a `ThemedEmptyState` with a matching CTA.
- [ ] `border-dashed` local empties reduced from 54 to ≤ 5.

## Gate 10 — Keyboard shortcuts documented

- [ ] `docs/design-system/keyboard-shortcuts.md` lists every global shortcut.
- [ ] `?` opens the shortcut help overlay.

## Gate 11 — Shared motion language applied

- [ ] `src/lib/motion-tokens.ts` shipped.
- [ ] Raw `duration-*` utilities reduced from 64 files to ≤ 10.
- [ ] All new animations use `motion-fx-*` utilities or the token constants.

## Gate 12 — Student Identity integrated

- [ ] `StudentIdentity` present in: sidebar, profile header, dashboard, exam-hub, weekly-report.

## Gate 13 — Learning Compass integrated

- [ ] `LearningCompass` present in: sidebar (sidebar variant), home hero (compact), classroom (sidebar), workspace (dock).

## Gate 14 — Workspace Flow integrated

- [ ] `LearningWorkspaceController` wraps: classroom chapter, reader, notes, flashcards, quiz, revision-pack.
- [ ] Stage handoff between reading → notes → flashcards → quiz verified.

## Gate 15 — Profile experience finalized

- [ ] Profile passes all above gates.
- [ ] All V3/V4/V5 primitives (`ambient-atmosphere`, `living-activity-ticker`, `raman-remembers`) mounted.
- [ ] Passport, locker, and identity metrics read identical values to Dashboard/Analytics (Data Quality gate).

## Cross-cutting

- [ ] State continuity: selected exam, chapter, filters, scroll position preserved across nav (via `useRestoreScroll` — Wave 2).
- [ ] Terminology drift eliminated (`copy-drift.md`).
- [ ] `docs/design-system/README.md` index published (Wave 4).
- [ ] `CHANGELOG.md` updated with 1.0 entry.

## Wave sign-off

| Wave | Owner | Status | Notes |
| --- | --- | --- | --- |
| 1 — Audit docs | Lovable | ✅ complete | `docs/audit/*.md` published. |
| 2 — Additive primitives | Lovable | ⬜ pending | Ship after user approval. |
| 3 — Migration sweep | Lovable | ⬜ pending | Batches A–E. |
| 4 — Cross-cutting gates | Lovable | ⬜ pending | A11y / perf / mobile / security / docs. |
