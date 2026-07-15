# RC1 Code Freeze

**Effective immediately upon RC1 tag. Lifts when v1.0 GA ships or when
this document is explicitly revoked.**

## The rule

> Every change must improve the student experience more than it
> increases complexity.

If a PR can't articulate the student-visible improvement in one
sentence, it does not merge during freeze.

## Allowed during freeze

- Bug fixes (any severity).
- Accessibility fixes.
- Performance improvements with a measured before/after.
- Consistency migrations to the primitives kit
  (`docs/component-duplication.md`).
- Documentation.
- Copy improvements matching `docs/experience-primitives.md` vocab.
- Design polish inside existing tokens.
- Developer experience: types, docs, tests, tooling.
- Analytics events named in `docs/rc1-instrumentation.md`.

## Not allowed during freeze

- New AI systems / agents.
- New dashboards.
- New routes (existing routes may not be deleted either — see
  `docs/rc1-release-checklist.md`).
- New learning modes.
- New workspace types.
- New recommendation engines.
- New primitives in `@/components/learning` beyond those documented.
- New database tables or columns.
- New provider changes.

## Change control

Every merged PR during freeze must carry ONE label:
`fix` · `a11y` · `perf` · `consistency` · `docs` · `copy` · `polish` · `dx` · `telemetry`.

Anything else is out of scope until freeze lifts.

## Exceptions

Only a P0 (see `docs/rc1-bug-triage.md`) may bypass the "allowed"
list — and only to unblock a shipping student, never to add capability.

## Lifting the freeze

Freeze lifts when **all** are true:

1. Beta metrics in `docs/rc1-product-metrics.md` reach their targets.
2. Zero open P0 or P1 in `docs/rc1-known-issues.md`.
3. Post-RC1 wave 1 items in `docs/rc1-future-roadmap.md` have been
   scoped (not necessarily shipped).
