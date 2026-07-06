# Exam Intelligence System — Proposed Approach

The full spec (categories, notifications, syllabus trees, PYQs, cut-offs, vacancies, current affairs, planner, tutor, notes, quiz, flashcards, mind maps, mocks, analytics, daily challenge, recommendations, search, knowledge graph) is a multi-month program. Building it in one pass would break the "production-ready before moving on" rule we just applied to the dashboard.

Recommendation: ship it in vertical slices, and start with the piece every later slice depends on — **the Exam context itself and its propagation through Raman + generators**. Everything else (PYQs, cut-offs, vacancies) plugs in once that spine exists.

## Slice 1 — Exam Studio spine (this task)

Ship a real, navigable Exam Studio that already influences the rest of the app:

1. **Schema (Lovable Cloud)**
   - `exam_categories` (slug, name, icon, sort)
   - `exams` (slug, category_id, name, short_name, authority, mode, official_url, overview jsonb, eligibility jsonb, pattern jsonb, tags text[])
   - `exam_subjects` → `exam_chapters` → `exam_topics` (tree, nullable weightage/importance)
   - `user_exam_selection` (user_id, exam_id, selected_at) — one row per user, upsert
   - RLS: exams/categories/tree readable by `anon` + `authenticated`; selection scoped to `auth.uid()`. GRANTs per house rules.
   - Seed a handful of exams across categories (JEE Main, NEET UG, UPSC CSE, SSC CGL, RPSC RAS, CUET) with realistic overview + pattern + a small syllabus tree, so the UI has something to render.

2. **Routes**
   - `/_authenticated/exam-studio` — category grid + featured exams, search box
   - `/_authenticated/exam-studio/$exam` — exam detail with tabs: Overview · Syllabus · Pattern · Strategy · Resources (Notifications, PYQs, Cut-offs, Vacancies, Current Affairs render as "Coming soon" cards so the IA is stable)
   - "Set as my exam" button → upserts `user_exam_selection`

3. **Shared `useSelectedExam()` hook** in `src/lib/exam-context.ts`
   - Reads current selection + returns the exam row, syllabus tree, and a compact `examPromptContext` string (name, pattern summary, current chapter).
   - Cached via TanStack Query.

4. **Raman + generators pick it up automatically**
   - Extend `missionCoach` / notes / quiz / flashcard prompt builders in `src/server/ai/prompts.server.ts` to accept an optional `exam` block and prepend it to the system prompt (syllabus, pattern, marking scheme, language).
   - Pass `examPromptContext` from client callers when a selection exists. No breakage when it's null.

5. **Dashboard surface**
   - Small "Preparing for {exam}" chip on the dashboard header, linking to Exam Studio. Changing exam updates every subsequent AI call.

6. **Design**
   - Reuse existing tokens/primitives (`PageShell`, `Section`, `PrimaryActionLink`, card + rounded-3xl styles from Study Hub). No new visual language.

## What's explicitly out of scope for Slice 1

Deferred to later slices, in this rough order:
- Slice 2: PYQ library + AI explanation/notes/quiz generation from a paper
- Slice 3: Topic weightage analytics + cut-off & vacancy charts (needs data pipeline)
- Slice 4: Current affairs adapter + Daily Challenge exam-awareness
- Slice 5: AI Study Planner integration (30/60/90/180/365 day generators)
- Slice 6: Natural-language search over the exam knowledge graph
- Notifications/API ingestion, mind maps generator, mock test studio, voice tutor, offline, regional languages

## Two decisions I need from you before writing code

1. **Seed data source for Slice 1.** Two options:
   - **(A) Curated static seed** — I write the initial ~6 exams' overview/pattern/syllabus by hand in a migration. Fast, deterministic, no external calls.
   - **(B) AI-generated seed at runtime** — first visit to an exam triggers `google/gemini-3-flash-preview` to draft the overview/pattern/syllabus, cached to DB. More coverage, but every new exam costs credits and needs human review.

   I recommend **A for Slice 1** and layer B in behind an admin/curator flow later.

2. **Selection scope.** One exam per user vs. multiple pinned exams?
   I recommend **one active exam** (single `user_exam_selection` row, upsert) — this is what makes Raman feel like "your JEE mentor" instead of a switcher.

Confirm those two and I'll implement Slice 1 end-to-end. If you'd rather I just pick sensible defaults (A + single exam) and start building, say "go".
