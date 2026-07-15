# RC1 Changelog

Human-readable, student-facing. One entry per shipped change during
freeze. Prepend newest to the top.

Categories match `docs/rc1-code-freeze.md` labels:
`fix` · `a11y` · `perf` · `consistency` · `docs` · `copy` · `polish` · `dx` · `telemetry`.

## Unreleased

**consistency**
- Added universal Focus Mode primitive (`<FocusMode>`,
  `<FocusModeButton>`, `useFocusMode`) exported from
  `@/components/learning`. Wraps native browser fullscreen, hides app
  chrome via a single CSS rule, keyboard shortcuts (F / Esc),
  accessible (`aria-pressed`, labelled). Reference wiring:
  `/flashcards`. Per-module chrome customisation, Deep Focus
  analytics, and Raman suggestions are scheduled for post-RC1
  (`docs/rc1-future-roadmap.md#focus-mode`).


## v1.0.0-rc1 — Initial release candidate

**consistency**
- Reference workspaces (`/quizzes`, `/flashcards`, `/read`) now use
  the canonical `WorkspaceHero` + `ContextualLoader` +
  `ContextualEmpty` + `SmartNextActions` pattern.
- `/dashboard` mounts `LivingHome` at the top.
- Session Complete surfaces `SmartNextActions` — no more dead ends
  after a session.

**docs**
- Added the RC1 documentation set:
  `experience-primitives.md`, `rc1-product-audit.md`,
  `navigation-audit.md`, `component-duplication.md`,
  `product-consistency-score.md`, `rc1-release-checklist.md`,
  `rc1-polish-report.md`, `rc1-known-issues.md`,
  `rc1-future-roadmap.md`, `rc1-code-freeze.md`,
  `rc1-instrumentation.md`, `rc1-beta-program.md`,
  `rc1-product-metrics.md`, `rc1-bug-triage.md`,
  `rc1-changelog.md`, `rc1-rollback-plan.md`, `rc1-qa-checklist.md`,
  `CONTRIBUTING.md`.

**polish**
- Canonical hero configurations (Library / Player / Story) documented
  and applied to reference workspaces.
- Loader preset table locked at 9 presets.

**dx**
- Barrel export `@/components/learning` so any workspace adopts the
  primitives kit with one import line.
