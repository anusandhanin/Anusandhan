# V4 — Navigation Audit

Every route in `src/routes/**` classified. **Nothing is deleted** in V4 — routes are re-classified and, where merged, become redirect aliases to the owner route.

Legend: **P** primary destination · **S** secondary owner (owns a capability, reached from a primary) · **C** contextual (only entered mid-flow) · **A** admin · **D** developer · **O** orphan (unreachable today, must be adopted or aliased) · **X** public marketing.

## Primary (5)

| Route | Class | Notes |
|-------|-------|-------|
| `/` | P | Home / discovery |
| `/classroom` | P | Learn/Understand/Practice/Revise/Resources tabs |
| `/exam-hub` | P | Overview/Syllabus/CA/PYQs/Mocks/Analytics/Resources |
| `/raman` | P | Orchestration engine |
| `/profile` | P | Learner surface (absorbs Community) |

## Secondary — owner surfaces (kept)

`/read/*`, `/notes`, `/flashcards`, `/quizzes`, `/quiz/$id`, `/mistake-book`, `/pyqs`, `/pyqs/session/$id`, `/planner`, `/timeline`, `/weekly-report`, `/knowledge-graph`, `/concept/$topic`, `/concepts/$conceptId`, `/revision-pack/$id`, `/raman/tutor`, `/raman/mentor`, `/raman/memory`, `/raman/history`, `/raman/insights`, `/raman/uploads`, `/raman/planner`, `/exam-hub/$examId`, `/exam-studio`, `/exam-studio/$exam`, `/quest`, `/quest/$id`, `/quest/$id/report`, `/quest/observatory`, `/onboarding`, `/library`, `/journey`.

## Contextual (kept, only reached mid-flow)

`/classroom/$chapter`, `/classroom/features/$feature`, `/read/$noteId`, `/pyqs/session/$id`, `/quest/$id`, `/quest/$id/report`, `/revision-pack/$id`, `/exam-hub/$examId`.

## To be merged → alias (redirect to owner)

| Legacy route | Redirects to | Reason |
|--------------|-------------|--------|
| `/ai/notes` | `/notes` (owner: `notes`) | Duplicate Notes |
| `/ai/flashcards-studio`, `/ai/smart-flashcards` | `/flashcards` | Duplicate Flashcards |
| `/ai/quiz-generator`, `/ai/quiz-studio` | `/quizzes` | Duplicate Quiz |
| `/ai/study-planner`, `/raman/planner` | `/planner` | Duplicate Planner |
| `/mentor` | `/raman/mentor` | Duplicate Mentor |
| `/ai/tutor`, `/ai/nova` | `/raman/tutor` | Duplicate Tutor |
| `/ai/pdf` | `/read` | Duplicate Reader |
| `/ai/revision-studio` | `/classroom` → revision tab | Duplicate Revision |
| `/ai/mind-maps` | `/classroom` → understand/mind-maps | Duplicate |
| `/ai/infographics` | `/classroom` → understand/infographics | Duplicate |
| `/ai/doubt-solver` | `/classroom` → understand/doubt-solver | Duplicate |
| `/ai/mock-tests` | `/exam-hub` → mocks | Duplicate |
| `/ai/learning` | `/classroom` | Umbrella page → primary |
| `/dashboard`, `/workspace`, `/studio` | `/classroom` | Duplicate workspace |
| `/exam-studio` | `/exam-hub` → architect mode | Creation mode of Exam Hub |
| `/analytics`, `/performance`, `/progress` | `/profile/progress` | Merged into Profile |
| `/achievements`, `/badges`, `/certificates`, `/gamification` | `/profile/achievements` | Merged |
| `/community`, `/community/*`, `/leaderboard`, `/compete`, `/comparator` | `/profile/community` | Community into Profile |
| `/referrals` | `/profile/referrals` | |
| `/career` | `/profile/career` | |
| `/challenges` | `/profile/quest` | Quest is progress visualiser |
| `/settings/*`, `/billing` | `/profile/settings`, `/profile/billing` | |
| `/study-hub`, `/study-hub/*`, `/study.test-studio` | Practice sessions launch payload | Not a page — an intent |
| `/learning-map` | `/classroom` → knowledge-graph | Duplicate |
| `/raman/command-center`, `/raman/mentor-console`, `/raman/mentor-dashboard`, `/raman/mentor-review`, `/raman/$` | `/raman` | Consolidate |

## Orphans (currently reachable only by URL — must be adopted)

`/ai/doubt-solver` · `/knowledge-graph` · `/raman/memory` · `/ai/mind-maps` · `/ai/infographics` · `/ai/revision-studio` · `/ai/smart-flashcards` · `/timeline` · `/weekly-report` · `/quest/observatory` · `/comparator` · `/compete` · `/workspace` · `/study-hub` · `/mistake-book`.

Adoption rule: each orphan MUST appear as an `entryPoints` target of at least one primary destination and MUST expose `searchIntents()` so universal search finds it.

## Admin (fenced off, unchanged)

`/admin`, `/admin-console`, `/admin.ai-health`, `/admin.auth`, `/admin.beta`, `/admin.content`, `/admin.diagnostics`, `/admin.feedback`, `/admin.notifications`, `/admin.observability`, `/admin.ocr`, `/admin.overview`, `/admin.pipeline`, `/admin.pyq-ops`, `/admin.pyq-review`, `/admin.referrals`, `/admin.retrieval`, `/admin.runtime`, `/admin.storage`, `/admin.studio`.

## Developer (fenced off)

`/developer`, `/changelog`.

## Public marketing (unchanged)

`/about`, `/pricing`, `/contact`, `/privacy`, `/terms`, `/auth`, `/auth-callback`, `/categories`, `/categories/$slug`, `/join/$referralCode`, `/leaderboard` (public teaser), `/raman` (public splash at `/raman.tsx`).

## Summary

- **Primary**: 5
- **Secondary owner routes retained**: 31
- **Contextual retained**: 8
- **Aliases (redirect only)**: 35
- **Orphans to adopt**: 15
- **Admin**: 20 (fenced)
- **Developer**: 2
- **Public**: 12

No route is deleted. Every capability keeps working. Discoverability is fixed at the surface, not the router.
