# Anusandhan 1.0 — Route & Surface Inventory

Generated: Wave 1 of the 1.0 Readiness Audit. Purely descriptive — no code changes made.

## Authenticated routes

**Total: 97 route files** under `src/routes/_authenticated/`.

Grouped by domain:

| Domain | Count | Representative routes |
| --- | --- | --- |
| Classroom & Reader | 6 | `classroom.tsx`, `classroom.index.tsx`, `classroom.$chapter.tsx`, `classroom.features.$feature.tsx`, `read.index.tsx`, `read.$noteId.tsx` |
| Study workspaces | 6 | `notes.tsx`, `flashcards.tsx`, `quizzes.tsx`, `quiz.$id.tsx`, `revision-pack.$id.tsx`, `workspace.tsx` |
| AI studios (`ai.*`) | 15 | `ai.tutor`, `ai.notes`, `ai.nova`, `ai.study-planner`, `ai.mock-tests`, `ai.quiz-studio`, `ai.quiz-generator`, `ai.smart-flashcards`, `ai.flashcards-studio`, `ai.revision-studio`, `ai.mind-maps`, `ai.infographics`, `ai.pdf`, `ai.doubt-solver`, `ai.learning` |
| Exam / Mock / PYQ | 6 | `exam-studio.tsx`, `exam-studio.$exam.tsx`, `pyqs.tsx`, `pyqs.session.$id.tsx`, `mistake-book.tsx`, `performance.tsx` |
| Raman surfaces | 12 | `raman.tsx`, `raman.index`, `raman.tutor`, `raman.mentor`, `raman.mentor-console`, `raman.mentor-dashboard`, `raman.mentor-review`, `raman.planner`, `raman.insights`, `raman.memory`, `raman.history`, `raman.command-center`, `raman.uploads` |
| Identity & Progress | 10 | `profile.tsx`, `dashboard.tsx`, `progress.tsx`, `analytics.tsx`, `journey.tsx`, `timeline.tsx`, `achievements.tsx`, `badges.tsx`, `certificates.tsx`, `weekly-report.tsx` |
| Community / Growth | 8 | `community.*` (3), `challenges.tsx`, `compete.tsx`, `leaderboard`-adjacent, `referrals.tsx`, `gamification.tsx` |
| Concepts / Knowledge | 5 | `concept.$topic.tsx`, `concepts.$conceptId.tsx`, `knowledge-graph.tsx`, `learning-map.tsx`, `library.tsx` |
| Study Hub | 3 | `study-hub.index.tsx`, `study-hub.new.tsx`, `study-hub.$topic.tsx` |
| Admin | 18 | `admin.*` (auth, ai-health, beta, content, diagnostics, feedback, notifications, observability, ocr, overview, pipeline, pyq-ops, pyq-review, referrals, retrieval, runtime, storage, studio) + `admin-console` + `admin.tsx` |
| Misc | 8 | `onboarding`, `billing`, `bookmarks`, `career`, `changelog`, `comparator`, `developer`, `settings.notifications`, `mentor.tsx`, `studio.tsx`, `planner.tsx` |

## Shared primitives already available

| Primitive | Location | Purpose |
| --- | --- | --- |
| `ThemedEmptyState` | `src/components/system/themed-empty-state.tsx` | Standardized empty state |
| `ThemedLoader` | `src/components/system/themed-loader.tsx` | Learning-themed loading placeholders |
| `UniversalContextBar` | `src/components/system/universal-context-bar.tsx` | Exam · Subject · Chapter · Concept · Stage · Session XP |
| `AppMetricCard` / `AppPanel` / `AppCard` / `AppEmptyState` / `AppFilters` / `AppSearch` / `AppStatGrid` / `AppToolbar` | `src/components/app/ui/*` | Reusable card/panel primitives |
| `StudentIdentity` | `src/components/identity/student-identity.tsx` | Cross-surface identity chip |
| `LearningCompass` | `src/components/intelligence/learning-compass.tsx` | Contextual next-best-action |
| `LearningWorkspaceController` | `src/components/intelligence/learning-workspace-controller.tsx` | Unified study flow shell |
| `COPY` microcopy | `src/lib/microcopy.ts` | Platform strings |
| `useKeyboardShortcuts` | `src/hooks/use-keyboard-shortcuts.ts` | Global hotkeys |
| `delight-moments` | `src/lib/delight-moments.ts` | Celebration toasts |

## Adoption snapshot (files that import each primitive)

| Primitive | Files using |
| --- | --- |
| `ThemedEmptyState` | 1 |
| `ThemedLoader` | 1 |
| `UniversalContextBar` | 1 |
| `StudentIdentity` | 2 |
| `LearningCompass` | 2 |
| `LearningWorkspaceController` | 1 |

**Finding:** every V7 primitive exists but is used almost exclusively in its own definition file. Adoption is the biggest lever for 1.0.

## Domain snapshot for later waves

- **Wave 3 batch A (Profile + Identity)** — 10 routes touch progress/identity metrics.
- **Wave 3 batch B (Classroom/Reader/Notes/Flashcards/Quiz)** — 12 routes.
- **Wave 3 batch C (Exam Hub / Mocks / PYQ / Analytics)** — 8 routes.
- **Wave 3 batch D (Raman)** — 12 routes.
- **Wave 3 batch E (Site chrome)** — sidebar / top bar / bottom nav / breadcrumbs / notifications / quick actions.

Admin routes are excluded from the student-facing polish pass.
