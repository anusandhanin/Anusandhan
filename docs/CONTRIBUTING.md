# Contributing to Anusandhan (during RC1 freeze)

Welcome. Anusandhan is in **RC1 code freeze** — see
`docs/rc1-code-freeze.md`. This guide is short on purpose.

## Before you touch code

1. Read `docs/experience-primitives.md` — the design system contract.
2. Read `docs/rc1-code-freeze.md` — what may and may not merge now.
3. Skim `docs/rc1-known-issues.md` — your idea may already be tracked.
4. If you're fixing a bug, follow `docs/rc1-bug-triage.md`.

## The one rule

Every change must improve the student experience more than it
increases complexity. If you can't state the student-visible
improvement in a single sentence in your PR description, it will not
merge during freeze.

## PR checklist

- [ ] The change fits one of the freeze-allowed labels
      (`fix` / `a11y` / `perf` / `consistency` / `docs` / `copy` /
      `polish` / `dx` / `telemetry`). Set the label.
- [ ] `bunx tsgo --noEmit` clean.
- [ ] `bun run lint` clean.
- [ ] If you touched a route, `docs/rc1-qa-checklist.md` learning
      journeys still pass.
- [ ] If you touched a primitive in `src/components/learning/`, you
      updated `docs/experience-primitives.md`.
- [ ] If you added a telemetry event, it is in
      `docs/rc1-instrumentation.md` and something else was removed.
- [ ] `docs/rc1-changelog.md` has an entry under Unreleased.

## Style

- **Composition over duplication.** Prefer to compose primitives
  rather than fork them. If a primitive doesn't fit, fix the
  primitive (and its docs) rather than making a one-off.
- **Semantic tokens only.** No `text-white`, no hex, no arbitrary
  colours.
- **Motion via existing tokens** (`animate-fade-in`,
  `animate-fade-up`, `animate-pulse`). Anything else is bespoke.
- **Copy vocabulary** matches `docs/experience-primitives.md`.
  Banned: _AI, Smart, Magic, AI-powered, Boost, Generate_ (as a
  button).
- **File edits over rewrites.** Use targeted edits; a full rewrite
  during freeze is almost always the wrong tool.

## When your change doesn't fit RC1

Do not smuggle it in. Add it to `docs/rc1-future-roadmap.md` with:

- The student problem it solves.
- Evidence from beta (or "no evidence yet — flagged for observation").
- Which wave (1 / 2 / 3) it belongs to.

Great features live longer when they wait for evidence.

## Getting help

Beta questions → beta channel.
Bug triage questions → `docs/rc1-bug-triage.md`.
Primitives questions → `docs/experience-primitives.md`.
Everything else → open a discussion, not a PR.
