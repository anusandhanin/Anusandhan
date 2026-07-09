## Complete Exam Hub — Phased Plan

The spec covers ~20 subsystems (dashboard, notifications ingestion, eligibility engine, syllabus intelligence, PYQ intelligence, cutoff analytics, vacancy forecasting, roadmap, AI insights, gamification, offline, admin, etc.). Landing all of it in one turn would produce thousands of lines of speculative code against tables that don't exist. Split into 5 phases; ship phase 1 immediately.

Existing foundation to build on (do NOT rewrite): `src/components/exam-hub/workspace-shell.tsx` (10-section left nav), `readiness-dashboard.tsx`, `syllabus-view.tsx`, `src/routes/exam-hub.$examId.tsx`, `src/lib/exam-catalog.ts`, and existing tables `exams`, `exam_notifications`, `exam_intelligence`, `pyq_*`, `learner_stats`.

### Phase 1 — Navigation + Dashboard depth (this turn)

Extend the left-nav sections and enrich the Dashboard with the spec's blocks, all on data already available (catalog + existing tables + derived mock where DB is empty). No new tables.

1. `workspace-shell.tsx` — add sections: `upcoming`, `calendar`, `timeline`, `cutoffs`, `vacancies`, `roadmap`, `insights`, `bookmarks`. Keep existing 10. Group nav under "Overview / Prepare / Intelligence / Manage" headings.
2. New presentational components under `src/components/exam-hub/`:
   - `dashboard-hero.tsx` — exam header + countdown + readiness ring + key stats
   - `todays-mission.tsx` — pulls from existing `daily_missions` hook, fallback derived
   - `weak-areas.tsx`, `recent-activity.tsx`, `recommendations.tsx`, `study-streak.tsx` — read `learner_stats` where present, empty-state otherwise
   - `upcoming-exams-list.tsx`, `exam-calendar.tsx` (month grid), `exam-timeline.tsx` (vertical roadmap)
   - `pyq-intelligence-panel.tsx` — heatmap + frequency chart from `pyq_yearly_stats`/`pyq_concept_weights`
   - `cutoff-panel.tsx`, `vacancy-panel.tsx` — chart shells with "data coming soon" empty state when tables are absent
   - `roadmap-view.tsx` — 17-stage lifecycle (Notification → Joining) with status pills
   - `ai-insights-panel.tsx` — bullet insights derived from readiness + weak areas
   - `bookmarks-panel.tsx` — reads existing `bookmarks` table
3. Wire sections in `exam-hub.$examId.tsx` route (add cases to the section switch, update `validateSearch`).
4. Countdown util `src/lib/exam-hub/countdown.ts`.
5. All copy responsive, semantic tokens only, aria labels on interactive elements.

Deliverable: fully navigable Exam Hub covering every spec section visually, with real data where tables exist and clean empty states where they don't.

### Phase 2 — Data model + ingestion (next turn)

Migrations: `exam_cutoffs`, `exam_vacancies`, `exam_eligibility_rules`, `exam_roadmap_milestones`, `exam_bookmarks`, extend `exam_notifications` with `ai_summary`, `impact`, `priority`, `deadline`. GRANTs + RLS + seed for 3 flagship exams. Server fns to read/aggregate.

### Phase 3 — Eligibility engine + PYQ AI

Rule-based eligibility evaluator (server fn), explanations, alternative-exam suggestions. Expand PYQ panel with concept heatmap, difficulty evolution, and prediction using existing `pyq_concept_weights`.

### Phase 4 — Predictions + Roadmap generator

Readiness → expected score / percentile / cutoff-clearance probability (server fn using `learner_stats` + `exam_cutoffs`). Auto-generate personalised roadmap milestones per user.

### Phase 5 — Ingestion, notifications, gamification, admin, offline

Corpus-sync sources for official portals (reuse `src/lib/corpus-sync`), notification fan-out (push/email/in-app), gamification hooks, admin CRUD under `_authenticated/admin.exam-hub.tsx`, offline PWA cache for syllabus/PYQs/roadmaps.

### Technical notes

- All new files pure frontend in phase 1; zero migrations.
- Server-fn calls only through existing `_authenticated` gating.
- Charts: reuse whatever chart lib is already installed (recharts if present) — inspect before adding.
- Left-nav grouping done inside existing shell to avoid breaking deep links.

Say "go" to execute Phase 1.