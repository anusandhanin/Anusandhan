# Navigation Audit

`src/routes/_authenticated/` currently has **109 route files**. That is
more destinations than any student will ever explore. This audit
categorises each cluster and recommends **merge / move / demote / keep**.
No new navigation is proposed anywhere.

## Test

Every destination in permanent nav must answer:
_"Why does this deserve permanent navigation?"_

If the answer is "so it's reachable", the destination should be a
**tab, section, or in-page link** — not a nav item.

## Verdicts by cluster

### Raman (13 routes → 3) — MERGE
Current: `raman`, `raman.command-center`, `raman.history`,
`raman.insights`, `raman.memory`, `raman.mentor`, `raman.mentor-console`,
`raman.mentor-dashboard`, `raman.mentor-review`, `raman.planner`,
`raman.tutor`, `raman.uploads`, `raman.index`.

Keep:
- `raman` (chat + insights + planner + memory as tabs)
- `raman.history` (permanent — students look for past chats)
- `raman.mentor` (mentor-facing entry; console/dashboard/review as tabs)

Everything else becomes a tab inside one of those three routes.

### Admin (20 routes) — MOVE off student nav
`admin.*` should never appear in student navigation and should be split
into an `admin/` layout with tabs for `overview`, `content`, `ops`,
`observability`, `runtime`, `storage`, `ai-health`, `notifications`,
`beta`, `pipeline`, `pyq-ops`, `pyq-review`, `referrals`, `retrieval`,
`studio`, `feedback`, `diagnostics`, `auth`, `ocr`. Lazy-split so
students never download the bundle.

### AI Studios (11 routes) — MERGE + rename
Current: `ai.doubt-solver`, `ai.flashcards-studio`, `ai.infographics`,
`ai.learning`, `ai.mind-maps`, `ai.mock-tests`, `ai.notes`, `ai.nova`,
`ai.pdf`, `ai.quiz-generator`, `ai.quiz-studio`, `ai.revision-studio`,
`ai.smart-flashcards`, `ai.study-planner`, `ai.tutor`.

- Merge `quiz-generator` + `quiz-studio` → one `studio/quiz`.
- Merge `flashcards-studio` + `smart-flashcards` → `studio/flashcards`.
- Rename the `ai.` prefix → `studio.` (kill the "AI" leak; Phase 5 copy
  rule).
- Demote `ai.nova`, `ai.tutor`, `ai.doubt-solver` under Raman as tabs
  — they duplicate assistant surfaces.
- Keep `studio/notes`, `studio/mind-maps`, `studio/infographics`,
  `studio/mock-tests`, `studio/planner`, `studio/pdf`,
  `studio/revision`.

### Profile satellites (5 routes) — MERGE
`profile`, `achievements`, `badges`, `certificates`, `referrals`,
`billing`, `changelog`, `settings.notifications`.

Keep `profile` and `billing` as top-level; the rest become tabs inside
profile.

### Quest / Compete / Community (8 routes) — DEMOTE
`quest.index`, `quest.$id`, `quest.$id.report`, `quest.observatory`,
`compete`, `community`, `community.$slug`, `community.ambassadors`,
`community.leaderboards`, `challenges`, `gamification`.

Not permanent nav. Move behind a single `community` entry with tabs.
Quests appear contextually on Dashboard via `SmartNextActions`.

### Analytics surfaces (7 routes) — MERGE
`analytics`, `performance`, `progress`, `weekly-report`, `journey`,
`timeline`, `learning-map`, `knowledge-graph`.

All are read-only views of the same Learning Graph. Merge into a
single `progress` route with tabs: _Overview · Timeline · Concept map
· Weekly report_.

### Duplicates / near-duplicates — MERGE or REMOVE
- `mistake-book` vs `revision-pack.$id` — one is a live list, the
  other a pack view. Keep both but cross-link; do not duplicate the
  "recent mistakes" section on Dashboard.
- `study-hub.index` vs `study-hub.new` vs `study-hub.$topic` — fine as
  a hub, but the `.new` route should be a modal, not a page.
- `study.test-studio` overlaps `ai.mock-tests` and `exam-studio` — pick
  one canonical mock-test creation surface.
- `library.tsx` vs `bookmarks.tsx` vs `notes.tsx` — three "my content"
  lists. Merge under `library` with tabs.

### KEEP as-is (earn permanent nav)
- `dashboard` — home.
- `classroom.index`, `classroom.$chapter` — content spine.
- `read.index`, `read.$noteId` — reading spine.
- `quizzes`, `quiz.$id` — practice spine.
- `flashcards` — memory spine.
- `pyqs`, `pyqs.session.$id` — exam prep spine.
- `exam-studio`, `exam-studio.$exam`, `exam-hub` (root) — exam surface.
- `raman` (with merged tabs) — assistant.
- `profile`, `billing`.
- `mentor`, `planner`, `career`.
- `onboarding`.

## Recommended student top-level nav (final shape)

```
Home        → /dashboard
Classroom   → /classroom
Reader      → /read
Practice    → /quizzes  (tabs: Quizzes · Flashcards · PYQs · Mock)
Progress    → /progress (tabs: Overview · Timeline · Concept map)
Raman       → /raman
Profile     → /profile
```

**7 top-level destinations.** Everything else is contextual or nested.

## Impact

- 109 routes → routing tree stays (backwards compatible), but nav
  surface shrinks to 7.
- Admin bundle lazy-split → smaller student bundle.
- "AI" prefix removed → copy audit unblocked.
- Raman becomes learnable — one entry, three tabs, one voice.
