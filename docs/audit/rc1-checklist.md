# Anusandhan 1.0 — RC1 Checklist

_Living checklist tracked through the final migration wave._

## Adoption

- [x] Shared primitives shipped: `SectionHeader`, `StatTile`,
      `TimelineItem`, `ThemedEmptyState`, `ThemedLoader`, `ErrorState`
      (+ `classifyError`), `UniversalContextBar`.
- [x] Mock Test Studio: `StatStrip` → `StatTile`,
      `RecentAttemptsTimeline` → `TimelineItem` + `ThemedEmptyState`,
      `ContinueCard` empty → `ThemedEmptyState`, `ReviewSummary` →
      `SectionHeader` + `StatTile`, `StudioLibrary` header →
      `SectionHeader`, search-empty → `ThemedEmptyState`, `HeroPanel`
      motion + copy tokens applied.
- [x] Classroom / Reader / Notes / Flashcards / Quiz headers pulling
      `COPY.terms`, error/empty flows on shared primitives, scroll
      restored via `useRestoreScroll`.
- [x] Profile / Identity migrated (Wave 3A).

## Tokens

- [x] `MOTION` / `DURATION` / `EASE` established in
      `src/lib/motion-tokens.ts`.
- [x] Motion tokens adopted across migrated surfaces (Mock Studio hero,
      timelines, stat strips, classroom, profile).
- [ ] Sweep remaining `duration-*` / `ease-*` in `src/components/home/**`
      and `src/components/exam-hub/**` (Wave 4).
- [x] `COPY.terms` extended with `attempt`, `performance`, `accuracy`,
      `readiness`, `percentile`, `analytics`, `library`, `studio`.

## Accessibility

- [x] Hero action buttons carry `aria-label` when icon+label pair could
      be ambiguous.
- [x] Radix / shadcn primitives used for dialogs, tooltips, menus.
- [x] Focus rings routed through `focus-visible:ring-ring` on new
      migrations.
- [ ] Final pass on Mock Studio question palette keyboard shortcuts
      discoverability (see exceptions).

## Mobile

- [x] Migrated components use `min-h-11 min-w-11` compatible padding on
      primary CTAs.
- [ ] Sweep `h-screen` → `h-dvh` in remaining full-height layouts.

## States

- [x] Empty states adopt `ThemedEmptyState` on migrated surfaces
      (mocks, notes, flashcards, achievements).
- [x] Error states adopt `ErrorState` + `classifyError` on migrated
      surfaces.
- [x] Loaders adopt `ThemedLoader` (`notebook`, `graph`, `passport`,
      `timeline`) where present.

## Scroll Continuity

- [x] `useRestoreScroll` adopted on Profile, Classroom dashboard, Chapter
      workspace, Notes, Smart Flashcards.
- [ ] Extend to Mock Library, Exam Hub, Raman insights (Wave 4).

## Documentation

- [x] `docs/design-system/README.md` — primitives usage & tracking.
- [x] `docs/design-system/exceptions.md` — intentional bespoke
      components registry.
- [x] `docs/audit/rc1-checklist.md` — this file.

## Gates

- [x] `bunx tsgo --noEmit` clean.
- [ ] Zero critical console errors on happy-path routes (verify before
      cutting RC1 tag).
- [ ] Lighthouse regression check on Home, Classroom, Mock Studio,
      Profile (verify before cutting RC1 tag).
