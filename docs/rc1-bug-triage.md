# RC1 Bug Triage

Every reported issue lands in one of three buckets within 24 hours.
Buckets drive scheduling; nothing else does.

## Definitions

### P0 — Ship-stopper
- Crashes on a supported browser.
- Data loss (session progress, notes, flashcards).
- Blocked learning: a task from `docs/rc1-beta-program.md` cannot
  be completed at all.
- Security or privacy exposure.

**Rule**: P0 breaks the code freeze. Fix, verify, hotfix within 24h.

### P1 — Major friction
- A core workflow works but takes visibly longer than it should
  (e.g. > 3s wait in a hot loop).
- Accessibility regression that blocks a keyboard-only or
  screen-reader user.
- Confusing UI that ≥ 30% of beta participants hit.
- Recommendation shown without a "Because…" reason.

**Rule**: Ship all P1s before broad release. Fix in the current
sprint; no waivers.

### P2 — Polish
- Copy, animation, layout drift, minor contrast, non-blocking
  inconsistency.
- Anything from `docs/rc1-known-issues.md` marked S3 or S4.

**Rule**: Batch into weekly polish PRs. Never delay release for a P2.

## Triage flow

1. New issue created → default label `triage`.
2. Reproduce. If you can't reproduce in 15 min, ask reporter for a
   session recording; do not guess.
3. Assign one of `P0` / `P1` / `P2`.
4. Cross-reference `docs/rc1-known-issues.md`:
   - If already listed → link the issue, keep severity aligned.
   - If new → add an entry there with the same severity mapping.
5. Assign an owner. Owner acks within 24h.
6. Fix → verify in the environment that reproduced → close.

## Verification requirements

- **P0**: fix + regression test + manual re-run of the failing task
  + note in `docs/rc1-changelog.md`.
- **P1**: fix + manual re-run + changelog note.
- **P2**: fix only.

## What gets refused

- "Would be nice if…" → routed to `docs/rc1-future-roadmap.md`, not
  triaged.
- "This is different from Notion / Anki / …" → refused unless it
  maps to one of the four beta feedback categories (Confusing /
  Missing / Slow / Bug).
- "Add a setting for X" → refused during freeze; settings are
  complexity.

## Weekly triage review

Every Friday, walk the open P1 list. Anything > 7 days old escalates
to P0 or gets a written justification for staying open.
