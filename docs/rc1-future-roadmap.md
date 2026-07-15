# Post-RC1 Future Roadmap

Only work that is **out of scope for RC1**. RC1 is the primitives +
three reference workspaces + the audit trail; everything below
follows.

Each item lists impact (from `docs/rc1-product-audit.md#phase-12`),
effort, and prerequisites. Items are grouped into three waves so a
future PM can ship them incrementally without breaking the additive
invariant.

## Wave 1 — "Feels like one app" (weeks 1–2 post-RC1)

Prerequisite: RC1 shipped, primitives kit unchanged.

### F-1. Delete `DailyMissionHero`, promote `LivingHome` sole hero
- Impact: huge — Dashboard becomes unambiguous.
- Effort: small. Delete component; fold mission concept into
  `TodaysJourney`.
- Prereqs: none.

### F-2. Mechanical loader migration (55 sites)
- Impact: perceived quality.
- Effort: medium — one PR per cluster (library / admin / analytics /
  raman / notes).
- Prereqs: none. `ContextualLoader` presets already cover every case.

### F-3. Mechanical empty-state migration (55 sites)
- Same shape as F-2. Add `primary` CTA to every empty state that
  currently lacks one (`bookmarks`, `mistake-book`, `certificates`).

### F-4. Add PYQ + Reader surfaces to `recommend()`
- Fixes dead-end transitions K-3.
- Effort: tiny — one-line addition to graph output.

### F-5. Copy sweep: remove "AI" from student-facing vocabulary
- Rename `ai.notes` display → "Notes"; `ai.quiz-generator` display →
  "Quiz Studio"; button "Generate" → "Create". Route paths stay for
  backwards compatibility.

## Wave 2 — Navigation simplification (weeks 3–4)

Prereq: Wave 1 done; nav can safely collapse without breaking primary
surfaces.

### F-6. Raman merge (13 → 3)
- Consolidate `raman.command-center`, `raman.insights`,
  `raman.memory`, `raman.planner`, `raman.tutor`, `raman.uploads`
  into tabs inside `/raman`.
- Keep `raman.history` and `raman.mentor` as top-level.
- Deep-link redirects for the merged routes.

### F-7. Analytics merge (7 → 1)
- Collapse `analytics`, `performance`, `progress`, `weekly-report`,
  `journey`, `timeline`, `learning-map`, `knowledge-graph` into
  `/progress` with tabs.

### F-8. Admin console lazy-split + tab layout
- 20 admin.* routes stay reachable but ship in a lazy chunk.
- Reduces student bundle.

### F-9. Mock-test dashboard pick-one
- Choose between `ai.mock-tests` and `mock-tests/studio/dashboard`.
- Redirect the other.

### F-10. Profile satellites merge
- `achievements`, `badges`, `certificates`, `referrals`,
  `changelog` become tabs inside `/profile`.

## Wave 3 — Depth features (weeks 5+)

These are earnest _new_ features and are explicitly not RC1 scope.

### F-11. `ContentSkeleton` primitive
- For layouts where shift matters (Reader body, Mock review).
- Sibling to `ContextualLoader`, documented in
  `experience-primitives.md`.

### F-12. `WorkspaceTile` primitive
- After Waves 1–2 reveal whether a single tile shape actually fits
  the surviving surfaces. Do not build speculatively.

### F-13. Provider-level Learning Graph memo
- Currently each subtree recomputes memos. Extract one snapshot memo
  on the provider; measurable render savings on Dashboard.

### F-14. Reader scroll throttle
- rAF-throttle checkpoint chip mount/unmount.

### F-15. Concept graph visualisation upgrade
- Replace the current placeholder concept-map with a real force graph
  once the merged `/progress` route stabilises (F-7).

### F-16. Streaming Raman replies
- Move Raman chat responses to SSE/streaming; keep the same voice
  rules from `experience-primitives.md`.

## Focus Mode

RC1 ships the primitive (`<FocusMode>`, `useFocusMode`) and one
reference wiring (Flashcards). The following build on it and are
post-RC1 work:

### F-17. Wire Focus Mode into every learning module
- Quiz player, Mock test, Reader viewer, Notes, Mind Maps, PDF
  Reader, Pomodoro, AI Tutor — mount `<FocusMode />` in the top-right.
- Tag any custom chrome that should hide with `data-app-header`,
  `data-app-footer`, `data-app-sidebar`, or `data-mobile-nav`.
- Per-module content chrome (Quiz: keep only question/options/timer/
  nav/flag/quit; Mock: keep only timer/palette/nav/mark/submit; etc.)
  is a **conditional render inside the module**, driven by
  `useFocusMode().active`. No new CSS.

### F-18. Deep Focus analytics
- Add two events to the fixed set in `docs/rc1-instrumentation.md`
  (delete two lower-value events to make room):
  `learning.focus_entered`, `learning.focus_exited` (with duration).
- Metrics: Deep Focus Today / Week / Month, Longest Session, Focus
  Streak, Session count. Project from events; no new table.
- Only uninterrupted focus sessions (no `focus_exited` before session
  end) contribute.

### F-19. Raman Focus Mode suggestions
- When Raman recommends a long session (mock > 60min, chapter with
  reading_time > 20min, mock test start), append one line:
  _"This is a long session — enter Focus Mode?"_
- Surface via existing `SmartNextActions` reason line; no new UI.
- Never interrupt an active session.


## Explicitly out of scope forever

- New AI agents (Raman is the only assistant).
- New session orchestrators (Session OS is the only one).
- New recommendation engines (Learning Graph is the only one).
- New empty-state / loader / hero primitives beyond those documented
  in `experience-primitives.md`.
- Marketing hero migration into the primitives kit (different
  audience, different constraints).

## Success metric for the roadmap

When Waves 1–2 complete, `docs/product-consistency-score.md` should
be re-run and the weighted average should read **≥ 8.3 / 10** without
any workspace scoring below **7**. That is the "one product" bar.
Wave 3 is discretionary depth.
