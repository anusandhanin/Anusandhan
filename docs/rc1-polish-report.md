# RC1 Polish Report

_What actually shipped in the polish waves that led to RC1._

## Summary

RC1 does **not** try to migrate all 55 legacy screens to the
primitives kit. It ships the primitives, proves them on three
reference workspaces, and documents the migration order so post-RC1
work is mechanical instead of design-heavy.

## What shipped

### Primitives (canonical, additive)

Under `src/components/learning/`:

- `WorkspaceHero` — Title · Context · Recommended next step
  (`Because…` + ETA) · Primary CTA · optional Secondary + Aside.
- `ContextualLoader` — 9 named presets, `role="status"`,
  `aria-live="polite"`, `animate-pulse` on brand icon.
- `ContextualEmpty` — Icon · Title · Description · Primary CTA
  (required) · optional Secondary.
- `SmartNextActions` — strip of 3 graph-driven cards; each renders
  the concept, `Because…` reason, ETA, and a Start button.
- `ConceptCard` — universal concept surface with strength bar, last
  practiced, related concepts, next-action row.
- `ConceptStrengthBadge` — 5-state ladder (Not seen yet · Needs
  attention · Needs review · Stable · Strong · Mastered).
- `LivingHome` bundle — `RamanBriefing`, `LivingHomeHero`,
  `TodaysJourney`, `ConceptHighlights`.
- All exported from `@/components/learning`.

### Workspace migrations (reference tier)

- **`/quizzes`** — replaced bespoke hero + `SkeletonGrid` +
  `EmptyState`; added `SmartNextActions`.
- **`/flashcards`** — replaced `SkeletonList` + `EmptyState`; added
  `SmartNextActions` after deck.
- **`/read`** — replaced `LoadingState` + `EmptyState`; added
  `SmartNextActions`.
- **`/dashboard`** — mounted `LivingHome` at the top of the shell.
- **Session complete** — added `SmartNextActions` so a finished
  session never dead-ends.

These four workspaces score **8.8–9.0** on the consistency scorecard;
they are the target for every other workspace.

### Cross-cutting

- Barrel export at `src/components/learning/index.ts` so any surface
  adopts primitives with one import line.
- `docs/experience-primitives.md` documents the canonical hero
  configurations (A/B/C), the full loader preset table, and the
  empty-state "always has a CTA" rule.

## What we deliberately did NOT do

Documented as future work; deferred to keep RC1 safe and reviewable.

1. **Mechanical migration of 55 remaining loaders / empty states.**
   Each is a small PR; the primitive already exists. Order lives in
   `docs/component-duplication.md`.
2. **Hero consolidation on Dashboard.** `LivingHomeHero` and
   `DailyMissionHero` still coexist; RC1 mounts the new one _above_
   the old one to prove parity before deletion.
3. **Raman route merge** (13 → 3). Primitives kit is a prerequisite;
   merge follows in `docs/rc1-future-roadmap.md`.
4. **"AI" copy sweep.** No component in the primitives kit uses "AI"
   as a label — but the `ai.*` route namespace and existing screen
   copy still do. Sweep is a text-only PR post-RC1.
5. **Admin route lazy-split.** Bundle work; scoped for post-RC1.

## Measurable outcomes

- Reference workspaces average consistency score **8.9 / 10**.
- Weighted product-wide score **6.4 / 10** — projected to **8.3**
  after the deferred work.
- Every primitive is < 150 LOC, has one job, and reads from existing
  systems only.
- Zero net new dependencies.
- Zero new routes.
- Typecheck clean.

## Design principles reinforced

1. **Compose, don't fork.** Duplicate primitives = design debt.
2. **One primary CTA per screen.** Everything else is secondary.
3. **Every wait is labelled.** No unlabeled spinners.
4. **Every empty state moves the student forward.**
5. **Every recommendation carries a reason.** No hype adjectives.
6. **Motion via tokens only.** Respect `prefers-reduced-motion`.
7. **Semantic colour tokens only.** No hardcoded hex, no `text-white`.

RC1 makes these principles executable. Post-RC1 work makes them
universal.
