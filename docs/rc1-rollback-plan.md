# RC1 Rollback Plan

If RC1 harms real students, roll back within 15 minutes.

## When to roll back

Immediate rollback (no meeting required) if **any** of:

- Sign-in / auth is broken for > 5 min.
- Session data appears lost or corrupted for any student.
- Dashboard fails to render for > 5% of loads.
- P0 security or privacy issue confirmed.
- Learning Graph returns empty for all users.

Do NOT roll back for a single-user issue, a P1 friction, or a
cosmetic regression. Those are hotfix candidates, not rollback
candidates.

## How rollback works

RC1 shipped only additive changes (no schema, no route removals, no
provider changes). Rollback is therefore a **deploy of the previous
tag** — nothing else.

1. Identify the last known-good tag (usually the tag just before
   `v1.0.0-rc1`).
2. Redeploy that tag via the standard publish flow.
3. Announce in the beta channel: "Anusandhan rolled back to
   `<tag>`. Reason: <one line>. ETA to redeploy: <hours>."
4. Open a P0 in `docs/rc1-known-issues.md` with root-cause link.
5. Do not attempt a forward-fix from `main`; branch from the
   rolled-back tag and cherry-pick.

## What rollback does NOT undo

- `learning_events` rows written during the bad window (they stay;
  they are additive telemetry).
- Any migration applied post-RC1 (there should be none during
  freeze; if one slipped through, it's the actual bug — fix it
  before rolling forward).
- User-created content (notes, flashcards, sessions) — additive by
  design.

## Post-rollback

- Do not lift the code freeze early because of a rollback.
- Do not add "prevent this" features. Fix the root cause and move on.
- Update `docs/rc1-known-issues.md` and `docs/rc1-changelog.md`
  before shipping the fix.

## Rollback rehearsal

Once, before broad beta: perform a dry-run rollback in staging.
Confirm redeploy takes < 15 min end-to-end. Record the elapsed time
in this file.

_Last rehearsal: **not yet performed**._
