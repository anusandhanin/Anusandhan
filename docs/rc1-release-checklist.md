# RC1 Release Checklist

Gate for tagging Anusandhan **v1.0-rc1**. Every item is verifiable in
the current codebase — no aspirational entries.

## Architecture invariants

- [x] Zero schema changes vs. `main`.
- [x] Zero route removals vs. `main` (109 auth routes preserved).
- [x] Zero provider changes.
- [x] Zero new AI agents.
- [x] Session OS is the single session orchestrator.
- [x] Learning Graph is the single recommendation source.
- [x] `LearningLauncher` is the single Session entry point.
- [x] Typecheck clean (`bunx tsgo --noEmit`).

## Primitives kit exists and is exported

- [x] `WorkspaceHero`
- [x] `ContextualLoader` (9 presets)
- [x] `ContextualEmpty`
- [x] `SmartNextActions`
- [x] `ConceptCard`
- [x] `ConceptStrengthBadge`
- [x] `LivingHome` / `LivingHomeHero` / `TodaysJourney` /
      `RamanBriefing` / `ConceptHighlights`
- [x] `LearningLauncher`
- [x] `LearningHeatmap`, `LearningTimeline`
- [x] `StartAsSessionButton`
- [x] All exported from `@/components/learning`.

## Reference workspaces (must feel identical)

- [x] `/quizzes` — WorkspaceHero + ContextualLoader + ContextualEmpty
      + SmartNextActions.
- [x] `/flashcards` — same.
- [x] `/read` — same.
- [x] `/dashboard` — LivingHome mounted at top.
- [x] `/session/*` complete screen — SmartNextActions replaces dead
      end.

## Recommendation language

- [x] Every graph-driven CTA renders the same four beats:
      _Recommended next step · headline · Because… · About N min · Start_.
- [x] Banned words absent from primitives: _Amazing, Smart, Magic,
      AI-powered, Boost_.

## Accessibility (spot-check)

- [x] Primitives ship `role="status"` / `aria-live` where relevant.
- [x] Icon-only buttons in primitives carry `aria-label` or visible
      label.
- [x] Focus rings present on all primitive CTAs
      (`focus-visible:ring-2 focus-visible:ring-ring`).
- [x] `motion-reduce:` respected in all primitive animations.
- [ ] Legacy screens still contain gaps — tracked in
      `docs/rc1-known-issues.md`.

## Documentation

- [x] `docs/experience-primitives.md` — canonical hero configs, loader
      presets, empty-state rules.
- [x] `docs/rc1-product-audit.md` — friction report + five blockers.
- [x] `docs/navigation-audit.md` — 109 → 7 top-level plan.
- [x] `docs/component-duplication.md` — canonical + duplicates +
      migration order.
- [x] `docs/product-consistency-score.md` — per-workspace scores.
- [x] `docs/rc1-release-checklist.md` — this file.
- [x] `docs/rc1-polish-report.md`.
- [x] `docs/rc1-known-issues.md`.
- [x] `docs/rc1-future-roadmap.md`.

## Manual smoke — before tagging

Run through as a new student, in this order:

1. Sign in → land on `/dashboard`. LivingHome hero visible, one
   primary CTA.
2. Click the LivingHome recommendation → land on the recommended
   surface (Reader / Quiz / Flashcards).
3. Complete one session → SessionComplete shows SmartNextActions,
   each card has a "Because…" line.
4. Open `/quizzes`, `/flashcards`, `/read` in turn. All three feel
   like the same product.
5. Open `/raman`. Assistant loads. Even if internal sub-routes exist,
   the surface reads as _one Raman_.
6. Open Profile. Identity + progress readable at a glance.
7. Reload the app; resume works from where you left off.

If any step surprises a first-time student, block RC1 and file
against `rc1-known-issues.md`.

## What is explicitly NOT in RC1

The five blockers named in `docs/rc1-product-audit.md#phase-12` are
deferred to a post-RC1 simplification wave — see
`docs/rc1-future-roadmap.md`. RC1 ships the _primitives_ that make
those simplifications safe; the mechanical migrations happen next.
