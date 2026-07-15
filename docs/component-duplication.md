# Component Duplication Audit

Evidence: `~40` component subfolders under `src/components/`; `~30`
files declaring a "hero" surface; `59` files rendering ad-hoc loaders;
multiple parallel empty-state, badge, and CTA-card implementations.

Format: **Canonical → Duplicates → Migration plan.** Migration is
_not_ executed in this audit — plan only.

---

## 1. Hero surfaces

**Canonical**: `src/components/learning/workspace-hero.tsx`
(`WorkspaceHero`).

**Duplicates found**:
- `src/components/dashboard/desktop-dashboard.tsx` — inline hero.
- `src/components/exam-hub/dashboard-hero.tsx` — bespoke.
- `src/components/mock-tests/mock-tests-hero-card.tsx` — bespoke.
- `src/components/classroom/study-features-showcase.tsx` — hero-ish.
- `src/components/classroom/command-center.tsx` — hero + content mash.
- `src/components/home/hero.tsx` + `hero-scene.tsx` — marketing (KEEP).
- `src/components/marketing/hero.tsx` — marketing (KEEP).
- `src/components/raman/desktop-raman-workspace.tsx` — inline hero.
- `src/routes/_authenticated/dashboard.tsx` — `LivingHomeHero` +
  `DailyMissionHero` stacked (**pick one**).
- `src/routes/_authenticated/profile.tsx` — inline identity hero.
- `src/routes/_authenticated/planner.tsx` — inline hero.
- `src/routes/_authenticated/performance.tsx` — inline hero.
- `src/routes/_authenticated/gamification.tsx` — inline hero.
- `src/routes/_authenticated/study-hub.index.tsx` — inline hero.

**Migration plan**:
1. Marketing heroes stay bespoke (different audience).
2. Every authenticated route hero → `WorkspaceHero` with
   `fallbackSurface` set. Aside slot handles per-page ornaments
   (streak ring, identity avatar, exam badge).
3. Delete `dashboard-hero`, `mock-tests-hero-card`,
   `study-features-showcase` once callers switch.
4. Dashboard: keep `LivingHomeHero`; delete `DailyMissionHero` (its
   content becomes a `TodaysJourney` row).

---

## 2. Empty states

**Canonical**: `src/components/learning/contextual-empty.tsx`
(`ContextualEmpty`).

**Duplicates found**:
- `src/components/ui/state.tsx` → `EmptyState` (~55 call sites).
- `src/components/app/ui/app-empty-state.tsx` (4 call sites) — same
  shape, different name.

**Migration plan**:
1. Keep `EmptyState` as a thin re-export of `ContextualEmpty` (or a
   deprecated alias) so the 55 call sites migrate mechanically.
2. Delete `app-empty-state.tsx`; migrate its 4 callers.
3. Rule: any empty state MUST have a primary CTA. Screens currently
   without one (`bookmarks`, `mistake-book`, `certificates`) become
   `ContextualEmpty` and pick up a CTA in the same edit.

---

## 3. Loaders / skeletons

**Canonical**: `src/components/learning/contextual-loader.tsx`
(`ContextualLoader`) for _labelled_ waits; page-level `Suspense`
fallbacks for route splitting.

**Duplicates found** (59 files):
- `SkeletonList`, `SkeletonGrid`, `LoadingState` (from
  `components/ui/state.tsx`).
- Ad-hoc `animate-pulse` divs across `library.tsx`,
  `admin.referrals.tsx`, `pyqs.tsx`, and 50+ more.

**Migration plan**:
1. Replace `SkeletonList`/`SkeletonGrid`/`LoadingState` call sites
   with `ContextualLoader preset="…"`.
2. Skeletons remain valid _only_ when the layout shift matters
   (Reader viewer, Mock review). For those, promote the current
   skeletons into a documented `<ContentSkeleton>` primitive under
   `components/learning/`.
3. Ad-hoc `animate-pulse` blocks → `ContextualLoader compact`.

---

## 4. Recommendation / next-action cards

**Canonical**: `src/components/learning/smart-next-actions.tsx`
(strip) and `src/components/learning/concept-card.tsx` (single card).

**Duplicates found**:
- `src/components/recommendations/*` — pre-graph recommendation
  cards; still rendered on some dashboards.
- `src/components/mission/daily-mission.tsx` — its "next action"
  block overlaps `SmartNextActions`.
- `src/components/nova/*` and `src/components/raman/*` — chat replies
  render their own suggestion chips.
- `src/components/intelligence/learning-compass.tsx` — parallel
  recommendation UI.

**Migration plan**:
1. `recommendations/*` → delete once `SmartNextActions` covers all
   surfaces (currently: Dashboard, Reader index, Quiz library,
   Flashcards, Session Complete).
2. Daily Mission → keep the mission concept, but its CTA row becomes
   `SmartNextActions items={3}`.
3. Chat suggestion chips → allowed (contextual to conversation), but
   they MUST call `recommend()` — no separate ranker.
4. `learning-compass` → wrap `useLearningGraph()` and render as
   `ConceptCard` for the top-N weak concepts. Drop bespoke ranking.

---

## 5. Status / strength badges

**Canonical**: `src/components/learning/concept-strength-badge.tsx`
(`ConceptStrengthBadge` — 5-state ladder).

**Duplicates found**:
- `components/ui/badge.tsx` (shadcn) — generic; KEEP for non-learning
  chrome.
- `components/adaptive/*` and `components/knowledge/*` render
  mastery / confidence pills bespoke.
- `components/gamification/*` render streak / rank badges bespoke —
  domain-specific, KEEP.

**Migration plan**:
1. Anywhere the semantic is _concept mastery_ → `ConceptStrengthBadge`.
2. Anywhere it's a generic tag → shadcn `Badge`.
3. Anywhere it's gamification (rank, streak, tier) → keep the bespoke
   component; document why in `docs/experience-primitives.md`.

---

## 6. CTA cards / tile grids

**Canonical**: none yet — `ConceptCard` is the closest, but it's
purpose-built for concepts.

**Duplicates found**:
- `components/cards/index.tsx` — generic CTA card.
- `components/classroom/study-features-grid.tsx` — feature tiles.
- `components/classroom/study-features-showcase.tsx` — bigger feature
  tiles.
- Dashboard hub cards (multiple files under `components/dashboard/`).
- `components/exam-hub/desktop-exam-workspace.tsx` — bespoke tile row.

**Migration plan**:
1. Introduce a `WorkspaceTile` primitive under `components/learning/`
   in a **later** pass — but only after the above migrations reveal
   whether a single shape actually fits. Do not build speculatively.
2. Meanwhile, converge on `rounded-2xl border bg-card p-5 sm:p-6`
   plus `hover:border-primary` — this is the shape `WorkspaceHero`
   uses; adopting it visually harmonises without a new primitive.

---

## 7. Progress indicators

**Canonical**: shadcn `Progress` + `ConceptStrengthBadge` bar segment.

**Duplicates found**: streak rings, mastery arcs, adaptive difficulty
gauges across `components/adaptive/*`, `components/exam-hub/*`,
`components/gamification/*`.

**Migration plan**: KEEP domain-specific gauges (they carry real
information). Ban generic progress bars outside shadcn `Progress`.

---

## Priority order for actual migration (later PRs)

1. Loaders (59 sites, mechanical, biggest visible win).
2. Empty states (55 sites, mechanical, unlocks Phase 3 rule).
3. Heroes (~14 authenticated call sites, opinionated but high-impact).
4. Recommendation cards (delete the pre-graph parallel UI).
5. Concept badges (small, tidy).

Each step is additive — the canonical primitive already exists, the
duplicates already work. No user-visible regressions expected.
