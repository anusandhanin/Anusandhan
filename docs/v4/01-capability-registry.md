# V4 — Capability Registry

Every capability MUST be registered in `src/lib/learning-capabilities/` via `registerLearningCapability(...)`. Consumers (Home, Search, Recommendations, Raman, Classroom, Exam Hub) read from the registry — never from feature modules directly.

## Descriptor shape (already defined in `capability.ts`)

`id · title · description · icon · workspace · supportedIntents · entryPoints · exitActions · dependencies · featureFlags · permissions · launch · resume · recommend · analytics · searchIntents`

V4 extends the runtime contract with three additional runtime fields tracked in `user_kv_store` (no schema change):

- `recentlyUsed: string[]` — last N capability ids per user
- `pinned: string[]` — user-pinned capability ids
- `visibility: "public" | "beta" | "premium" | "admin"`

## The full registry (target state, 39 capabilities)

Grouped by **owner surface**. `Ownership` = the surface where the capability lives full-screen. `Entry points` = every other surface that can launch it (Home cards, Search results, Raman actions, contextual completion screens).

### Classroom — Learn

| Id | Title | Owner route | Merges | Entry points |
|----|-------|-------------|--------|--------------|
| `reader` | Reader | `/classroom/reader` | `/read`, `/ai/pdf` | home, classroom, raman, search, notification |
| `notes` | Notes | `/classroom/notes` | `/notes`, `/ai/notes` | home, classroom, raman, search, reader |
| `bookmarks` | Bookmarks | `/classroom/bookmarks` | `/bookmarks`, `/exam-hub/bookmarks` | classroom, search, profile |
| `highlights` | Highlights | `/classroom/highlights` | reader/reader-highlights | classroom, reader, search |
| `library` | Library | `/classroom/library` | `/library` | classroom, search |
| `uploads` | Uploads | `/classroom/uploads` | `/raman/uploads` | classroom, raman, reader |

### Classroom — Understand

| Id | Title | Owner route | Merges | Entry points |
|----|-------|-------------|--------|--------------|
| `raman-tutor` | Tutor | `/raman/tutor` | `/ai/tutor`, `/ai/nova` | home, classroom, raman, search, reader |
| `doubt-solver` | Doubt Solver | `/classroom/doubt-solver` | `/ai/doubt-solver` | classroom, raman, reader, completion |
| `mind-maps` | Mind Maps | `/classroom/mind-maps` | `/ai/mind-maps` | classroom, raman, reader, completion |
| `infographics` | Infographics | `/classroom/infographics` | `/ai/infographics` | classroom, raman, notes, completion |
| `knowledge-graph` | Knowledge Graph | `/classroom/knowledge-graph` | `/knowledge-graph` | classroom, raman, search |
| `concept-pages` | Concept Pages | `/concept/$topic` (unchanged) | `/concepts/$id` alias | classroom, raman, search, reader |
| `learning-memory` | Learning Memory | `/raman/memory` | — | raman, classroom, profile |

### Classroom — Practice

| Id | Title | Owner route | Merges | Entry points |
|----|-------|-------------|--------|--------------|
| `flashcards` | Flashcards | `/classroom/flashcards` | `/flashcards`, `/ai/flashcards-studio`, `/ai/smart-flashcards` | home, classroom, raman, search, completion |
| `quiz` | Quiz | `/classroom/quiz` | `/quizzes`, `/quiz/$id`, `/ai/quiz-generator`, `/ai/quiz-studio` | home, classroom, raman, search, completion |
| `mistake-book` | Mistake Book | `/classroom/mistakes` | `/mistake-book` | home, classroom, raman |
| `practice-sessions` | Practice Sessions | `/classroom/practice` | `/study-hub` (as intent) | classroom, raman |

### Classroom — Revise

| Id | Title | Owner route | Merges | Entry points |
|----|-------|-------------|--------|--------------|
| `revision` | Revision Studio | `/classroom/revision` | `/ai/revision-studio`, `/revision-pack/$id` | home, classroom, raman, completion |
| `spaced-repetition` | Spaced Repetition | (mode of `revision`) | — | classroom, raman |
| `timeline` | Timeline | `/classroom/timeline` | `/timeline`, `/journey` | classroom, profile |
| `weekly-review` | Weekly Review | `/classroom/weekly-review` | `/weekly-report` | home, classroom, profile |
| `study-planner` | Study Planner | `/classroom/planner` | `/planner`, `/raman/planner`, `/ai/study-planner` | home, classroom, raman, exam-hub |

### Exam Hub

| Id | Title | Owner route | Merges | Entry points |
|----|-------|-------------|--------|--------------|
| `exam-overview` | Overview | `/exam-hub` | `/dashboard`, `/exam-hub/$examId` | home, exam-hub |
| `syllabus` | Syllabus | `/exam-hub/syllabus` | classroom.features/syllabus | exam-hub, classroom, raman |
| `current-affairs` | Current Affairs | `/exam-hub/current-affairs` | — | home, exam-hub, raman |
| `pyqs` | PYQs | `/exam-hub/pyqs` | `/pyqs`, `/pyqs/session/$id` | home, exam-hub, classroom, raman, search |
| `mock-tests` | Mock Tests | `/exam-hub/mocks` | `/ai/mock-tests`, `/exam-studio` (creation mode) | home, exam-hub, raman, completion |
| `exam-analytics` | Analytics | `/exam-hub/analytics` | `/analytics`, `/performance`, `/progress` | exam-hub, profile |
| `exam-resources` | Resources | `/exam-hub/resources` | `/library` (exam-scoped) | exam-hub |
| `cutoffs` | Cutoffs | `/exam-hub/cutoffs` | exam-hub panels | exam-hub |
| `vacancies` | Vacancies | `/exam-hub/vacancies` | exam-hub panels | exam-hub |
| `eligibility` | Eligibility | `/exam-hub/eligibility` | exam-hub panels | exam-hub |
| `readiness` | Readiness | `/exam-hub/readiness` | exam-hub panels | home, exam-hub |
| `exam-architect` | Exam Architect | `/exam-hub/architect` | `/exam-studio` | exam-hub (creation) |

### Raman

| Id | Title | Owner route | Merges | Entry points |
|----|-------|-------------|--------|--------------|
| `raman` | Raman (orchestrator) | `/raman` | `/raman/command-center` | everywhere via floating assistant |
| `raman-mentor` | Mentor (premium) | `/raman/mentor` | `/mentor`, `/raman/mentor-*` | raman, profile |
| `raman-history` | History | `/raman/history` | — | raman, profile |
| `raman-insights` | Insights | `/raman/insights` | — | raman, home |

### Profile / Community

| Id | Title | Owner route | Merges | Entry points |
|----|-------|-------------|--------|--------------|
| `progress` | Progress | `/profile/progress` | `/progress`, `/performance` | profile, home |
| `achievements` | Achievements | `/profile/achievements` | `/achievements`, `/badges`, `/certificates`, `/gamification` | profile |
| `quest` | Quest (visualiser) | `/profile/quest` | `/quest`, `/quest/observatory`, `/challenges` | profile — progress is ambient |
| `community` | Community | `/profile/community` | `/community`, `/community/*`, `/leaderboard`, `/compete`, `/comparator` | profile |
| `referrals` | Referrals | `/profile/referrals` | `/referrals` | profile |
| `career` | Career | `/profile/career` | `/career` | profile |
| `settings` | Settings | `/profile/settings` | `/settings/*` | profile |
| `billing` | Billing | `/profile/billing` | `/billing` | profile |

### Ambient / cross-surface

`daily-mission`, `continue-learning`, `notifications`, `universal-search`, `focus-mode`, `learning-launcher` — no owner route; rendered as widgets on Home / AppShell.

## Enforcement rules

1. A capability without a registered descriptor is **invisible** to Home, Search, Raman and recommendations.
2. `launch(payload)` is the only sanctioned way to enter a capability from another surface — features may never hard-code cross-links to each other.
3. Duplicate legacy routes remain reachable but **redirect** to the owner route (see `03-migration-plan.md`); the *capability* is single-source.
4. `entryPoints` is authoritative: Home / Search / Raman iterate the registry, filter by entry point, and render — no hand-maintained menus.
5. Every capability MUST implement at least one of `recommend` / `analytics` / `searchIntents` so it can be discovered proactively.
