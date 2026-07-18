# Anusandhan — Information Architecture Inventory

Single source of truth for the 5-workspace navigation model.
Every authenticated route in `src/routes/_authenticated/` is assigned
exactly one **primary workspace**. Cross-links are allowed only through
in-page CTAs, never through the sidebar.

## The 5 primary workspaces (global top nav)

| Workspace  | Root URL       | Purpose |
|------------|----------------|---------|
| Home       | `/dashboard`   | Today, momentum, recommended next actions |
| Classroom  | `/classroom`   | Studying — read, take notes, quiz, revise |
| Exam Hub   | `/exam-hub`    | Exam-specific prep — PYQs, mocks, readiness |
| Ask Raman  | `/raman`       | Conversational AI mentor & memory |
| Profile    | `/profile`     | Student — progress, settings, billing |

The top nav is permanent and contains only these five.
Everything else lives inside a workspace sidebar.

---

## HOME — `/dashboard`

Today's Mission, Continue Learning, Recommended, Recent Activity,
Notifications, Daily Challenge/Quest, Achievements preview, Leaderboard,
Referral, Announcements, Bookmarks, Search.

Routes:
- `/dashboard` — Today's Mission
- `/journey` — Learning Journey
- `/timeline` — Learning Timeline
- `/weekly-report` — Weekly Report
- `/progress` — Progress Overview
- `/analytics` — Analytics
- `/quest` · `/quest/$id` · `/quest/$id/report` · `/quest/observatory` — Daily Quest
- `/challenges` — Daily Challenge
- `/leaderboard` — Leaderboard
- `/bookmarks` — Bookmarks
- `/changelog` — Announcements
- `/onboarding` — First-run

## CLASSROOM — `/classroom`

Subjects, Reader, Notes, Flashcards, Quiz, Mind Maps, Ask Raman entry,
Planner, Library, Whiteboard, Concept pages, Learning Memory, Revision.

Routes:
- `/classroom` · `/classroom/$chapter` · `/classroom/features/$feature`
- `/study-hub` · `/study-hub/$topic` · `/study-hub/new`
- `/read` · `/read/$noteId` — Reader
- `/notes` · `/ai/notes` — Notes
- `/flashcards` · `/ai/flashcards-studio` · `/ai/smart-flashcards`
- `/quizzes` · `/quiz/$id` · `/ai/quiz-studio` · `/ai/quiz-generator`
- `/ai/mind-maps` — Mind Maps
- `/ai/infographics` — Infographics
- `/ai/pdf` — PDF workspace
- `/ai/study-planner` · `/planner` — Study Planner
- `/ai/revision-studio` · `/revision-pack/$id` — Revision
- `/ai/tutor` · `/ai/learning` — Tutor (legacy → Raman)
- `/ai/doubt-solver` — legacy → `/ask-raman`
- `/library` — Resources / Library
- `/learning-map` · `/knowledge-graph` — Learning Memory
- `/mistake-book` — Mistake Book
- `/concept/$topic` · `/concepts/$conceptId` — Concept pages
- `/workspace` — Whiteboard
- `/studio` — Uploads / Studio

## EXAM HUB — `/exam-hub`

Overview, Syllabus, PYQs, Mock Tests, Current Affairs, Performance,
Weak Areas, Analytics, Exam Calendar, Formula Library, Resources,
Intelligence, Readiness, Revision Planner.

Routes:
- `/exam-hub` · `/exam-hub/$examId`
- `/exam-studio` · `/exam-studio/$exam`
- `/pyqs` · `/pyqs/session/$id`
- `/ai/mock-tests` — Mock Tests
- `/study/test-studio` — Test Studio
- `/performance` — Performance Intelligence
- `/comparator` — Concept Comparator
- `/compete` — Competitive Hub
- `/career` — Career

## ASK RAMAN — `/raman`

New Conversation, History, Pinned, Saved, Uploads, OCR history,
Bookmarks, Recent Questions, Learning Memory, Conversation Search,
Templates, Prompt Library.

Routes:
- `/raman` — New Conversation (index)
- `/ask-raman` — Ask (canonical entry)
- `/raman/history` — History
- `/raman/memory` — Learning Memory
- `/raman/uploads` — Uploads / OCR
- `/raman/insights` — Insights
- `/raman/planner` — Planner
- `/raman/mentor` — Mentor (Premium)
- `/raman/mentor-console` · `/raman/mentor-dashboard` · `/raman/mentor-review`
- `/raman/command-center` — Command Center
- `/raman/tutor` — Tutor
- `/mentor` — legacy mentor entry
- `/ai/nova` — Nova (legacy alias)

## PROFILE — `/profile`

Overview, Progress, Mastery, Achievements, XP, Badges, Level, Streaks,
Goals, Stats, Preferences, Notifications, Billing, Referral Earnings,
Beta Access, Feedback, Support, Settings, Account.

Routes:
- `/profile` — Overview
- `/achievements` — Achievements
- `/badges` — Badges & XP
- `/certificates` — Certificates
- `/gamification` — XP & Rewards
- `/referrals` — Referral Earnings
- `/billing` — Billing / Subscription
- `/settings/focus` — Focus preferences
- `/settings/notifications` — Notification preferences
- `/developer` — Developer / Beta
- `/admin` — Admin Panel (role-gated; rendered as its own sub-section)

## Admin (role-gated, inside Profile)

`/admin`, `/admin/overview`, `/admin/roles`, `/admin/auth`,
`/admin/enroll-mfa`, `/admin/notifications`, `/admin/observability`,
`/admin/diagnostics`, `/admin/ai-health`, `/admin/runtime`,
`/admin/retrieval`, `/admin/pipeline`, `/admin/ocr`, `/admin/storage`,
`/admin/sessions`, `/admin/pyq-ops`, `/admin/pyq-review`,
`/admin/content`, `/admin/studio`, `/admin/beta`, `/admin/feedback`,
`/admin/referrals`, `/admin/index`.

## Community (surfaced via Profile → Community)

`/community` · `/community/$slug` · `/community/ambassadors` ·
`/community/leaderboards`.

---

## Consistency rules

1. **One sidebar component** — `WorkspaceSidebar`, driven by
   `src/lib/navigation/workspace-nav.ts`. No workspace ships its own.
2. **Top nav is immutable** — the 5 primary destinations only.
3. **No duplicate entries** — every route appears once in the sidebar
   config. Cross-workspace access is via in-page links.
4. **Same shell everywhere** — Radius, spacing, active state and
   collapse behaviour come from `WorkspaceSidebar`.
