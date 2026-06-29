# Changelog

## v1.0 – Pre Gemini Integration (2026-06-29)

**Status:** Stable · **Milestone:** Complete AI Learning Platform UI ·
**Phase:** Ready for AI Integration

First stable baseline of Anusandhan. The full product surface is shipped
with placeholder AI logic, ready for an external model provider to be
wired in without UI rework.

### Core Platform
- Branded homepage (Anusandhan, "India's AI Learning Companion") with
  glassmorphic hero, AI toolkit grid, testimonials, pricing, footer.
- Authentication via Lovable Cloud (email + Google), protected
  `_authenticated` route tree with redirect to `/auth`.
- Student dashboard with level/XP/streak summary and Raman companion
  widget.
- Admin dashboard for categories, subjects, quizzes, notes.
- Fully responsive layouts (mobile-first), light/dark theme toggle,
  shared app shell, header, footer, sticky glass navigation.

### AI Workspace (UI complete, model integration pending)
- **Raman AI Tutor** (`ai.tutor`, `ai.nova`) — ChatGPT-style workspace,
  sidebar history, pinning, folders, search, KaTeX + syntax
  highlighting, drag-and-drop PDF/image upload, streaming UI. Backed by
  existing `gpt-4o-mini` server route + `tutor-uploads` storage bucket.
- **AI Notes Generator** (`ai.notes`) — 10 note formats, folders,
  pin/save, PDF / Markdown / Print export.
- **AI Quiz Studio** (`ai.quiz-studio`, `ai.quiz-generator`) — 7 quiz
  types, multi-source generation, full-screen runner, palette,
  analytics.
- **AI Mock Test Studio** (`ai.mock-tests`) — 18 exam templates, timed
  runner, intelligence view, recovery mode, mentor panel.
- **AI Flashcards Studio** (`ai.flashcards-studio`,
  `ai.smart-flashcards`) — folders, multi-source generation, SRS flip
  mode.
- **AI Study Planner** (`ai.study-planner`) — 3-step wizard, calendar
  and task views, progress analytics.
- **AI Mind Maps Studio** (`ai.mind-maps`) — 8 layouts, 12 node types,
  zoom/pan, collapse, mini-map, exports.
- **AI Infographics Studio** (`ai.infographics`) — 16 templates,
  Canva-style grid editor.
- **AI Doubt Solver** (`ai.doubt-solver`) — 6 response modes
  (simple, detailed, step, hint, teacher, exam) with placeholder
  answers.
- **Homework Solver** — covered via Doubt Solver step/exam modes.

### Learning Features
- **Certificates** (`certificates`) — issuance UI + PDF export.
- **Bookmarks** (`bookmarks`) — folders, pinning, 9 content kinds.
- **Universal Search** — global ⌘K palette.
- **Upload system / File management** — Supabase storage
  (`tutor-uploads`), signed URLs, attachments on messages, drag-and-drop
  across tutor / notes / quizzes / flashcards.

### Student Experience & Gamification
- XP, levels (100-tier curve), daily streaks (with freeze), longest
  streak tracking — DB-driven via `SECURITY DEFINER` functions plus
  client overlay (`src/lib/gamification.ts`).
- 20 achievement badges across bronze / silver / gold / platinum tiers.
- Daily and weekly challenges, animated reward modal with confetti.
- Gamification Hub (`gamification`), Achievements, Badges, Challenges,
  Leaderboard pages.
- Compete hub (`compete`) — wrong-question bank, revision queue,
  tiered leaderboards.
- Premium analytics dashboard (`analytics`) with Recharts visualisations
  for speed / accuracy / topics / heatmaps.

### Raman AI Learning System (`mentor`)
- AI Mentor dashboard (weekly summary, strengths, weaknesses,
  next steps).
- Recovery Mode 2.0 + One-Click Revision Packs.
- AI Exam Hall Replay (per-question timeline, confidence, stress).
- Readiness Score & Study DNA (learning style, fast/slow subjects).
- Learning Journey + Motivation Center.
- Future-ready scaffolding: Career Roadmap, Parent Report, Teacher
  Insights views.

### Backend & Security
- Lovable Cloud database with append-only migrations.
- Roles in dedicated `user_roles` table + `has_role` security-definer
  helper.
- RLS enabled with explicit `GRANT`s on every public table.
- Hardened: correct-answers hidden via `get_quiz_questions` RPC; quiz
  scoring/XP via `submit_quiz_attempt`; leaderboards via secure RPCs;
  fixed search_path on all functions.
- `js-yaml` pinned via npm overrides to patch DoS advisory.

### Placeholder AI Architecture (preserved for integration)
- `src/lib/doubt-solver.ts`, `src/lib/mentor.ts`,
  `src/lib/mock-intelligence.ts`, `src/lib/mock-analytics.ts`,
  `src/lib/competitive.ts`, `src/lib/gamification.ts` — deterministic
  stub layers ready to be swapped for live model calls.
- `nova_sessions`, `messages`, `goals`, `recommendations`,
  `ai_notes`, `ai_note_folders`, quiz/flashcard generator tables —
  schema in place for any provider.

## Rollback

Use Lovable **History** or the message-level **revert** button to
restore this snapshot. If GitHub sync is enabled, tag the matching
commit `v1.0-pre-gemini`.
