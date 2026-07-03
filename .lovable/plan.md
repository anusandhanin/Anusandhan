## Goal
Take Phase 5 to a production-ready MVP: one polished Quiz Generator wired end-to-end with Raman, Notebook Notes, and the AI PDF workspace. Existing tables (`ai_generated_quizzes`, `ai_quiz_attempts`, `ai_quiz_folders`, `ai_quiz_generations`) already fit — no migration.

## Scope in this pass
- All sources: PDF (indexed chunks + selection handoff), selected text, AI Notes, entire chapter (`pdf_sections`), custom topic, subject + exam preset.
- All question formats: MCQ, True/False, Fill-in-the-Blank, Short Answer, Assertion–Reason, Match the Following, Numerical (with tolerance), Case-Based (passage + sub-questions).
- Customization: difficulty (Easy/Medium/Hard/Expert), count, language, syllabus coverage %, exam style preset, per-question time OR total timer, negative marking, shuffle.
- Attempt runner: keyboard-first, timer, flag/skip, per-question navigator, autosave to `ai_quiz_attempts` every answer, resume in-progress attempt.
- Post-submit: Raman explains each option, weak-concept detector, recommends related Notes, Flashcards, and PDF sections with jump links.
- Polish: mobile/tablet/desktop layouts, motion-safe animations, a11y (aria-live timer, focus rings, screen-reader results), reduced-motion, error/empty/offline states, optimistic history refresh.

## Deliverables

### 1. Route restructure
- Replace the stub `src/routes/_authenticated/ai.quiz-generator.tsx` with the new multi-step generator (Source → Format → Customize → Review → Generate).
- Keep `ai.quiz-studio.tsx` as the library/attempt/results shell; refactor to share the new attempt runner and results view.
- Add a stable "New quiz" CTA in the studio that routes to the generator.

### 2. Source picker component (`src/components/quiz/source-picker.tsx`)
Tabs: PDF · Notes · Chapter · Selected text · Topic · Exam preset.
- PDF: list of user's `pdf_documents`, optional page range and kind filter (formula/definition/example).
- Notes: searchable list from `ai_notes` with folder scoping.
- Chapter: after picking a PDF, list `pdf_sections` where `level=1`; user picks one.
- Selected text: consumes `pdf-handoff` seed if present, else free textarea.
- Topic: text input + optional subject dropdown.
- Exam preset: NEET, JEE Main, JEE Advanced, UPSC Prelims, GATE, Custom — sets style + default counts.

### 3. Format + customization step
- Multi-select chips for question formats (defaults to MCQ + T/F). Show per-format mini-preview.
- Sliders: number of questions (5–50), per-question time (off / 30s / 60s / 90s / 120s), total timer (off / 5–120 min).
- Toggles: shuffle, negative marking, show hints, bilingual (English + Hindi).
- Difficulty + syllabus coverage.

### 4. Generation pipeline
- Client function `buildQuizPrompt(settings, sourcePayload)` in `src/lib/quiz-prompt.ts` — assembles a strict JSON schema per format so Raman returns validated questions.
- Reuse `generateQuiz` from `src/lib/ai.functions.ts` (`/api/ai/generate` kind=`quiz`). Extend the request payload with new fields; server already forwards `data` verbatim.
- Zod validation on the response; on validation error, retry once with a corrective prompt, then fail with a clear toast.
- Persist to `ai_generated_quizzes` with:
  - `questions` = normalized array (see schema below)
  - `settings` = full generator settings + sourceRef
  - `source_type`, `source_content` mapped as today
- Insert a matching `ai_quiz_generations` row for the history feed.

### 5. Question schema (stored in `questions` JSON)
```text
{ id, kind: 'mcq'|'tf'|'fib'|'short'|'ar'|'match'|'numerical'|'case',
  prompt, options?, answer, tolerance?, pairs?, sub_questions?,
  explanation, difficulty, tags[], hint?, source_ref? }
```
`case` wraps a shared passage and its own list of sub-questions.

### 6. Attempt runner (`src/components/quiz/attempt-runner.tsx`)
- Timer bar (aria-live), question navigator grid with status (unseen/answered/flagged/current), previous/next, jump-to.
- Format-specific input components: `AnswerMCQ`, `AnswerTF`, `AnswerFIB`, `AnswerShort`, `AnswerAR`, `AnswerMatch` (drag or paired selects, keyboard fallback), `AnswerNumerical`, `AnswerCase`.
- Autosave `answers` + `current_index` + `flagged` on every change (debounced 500ms) into `ai_quiz_attempts`.
- Resume: if a `status='in_progress'` attempt exists for the quiz, offer Resume vs Start Over.
- Shortcuts: 1–4 pick option, F flag, Space next, Shift+Space back, Enter submit.

### 7. Grading + results
- Client-side grading for objective formats (MCQ, T/F, FIB exact/list, Numerical with tolerance, Match, AR).
- Server-side grading for Short Answer via Raman (`explainQuestion` extended with grading rubric) — returns score 0–1 per response.
- Results view: score ring, accuracy per format, time per question, weakest concepts, per-question explanation drawer.
- "Study this" panel: recommends related Notes/Flashcards/PDF sections by matching question `tags` and `source_ref` to `pdf_chunks` (reuse `searchPdf`) and `ai_notes`.

### 8. Cross-module integration
- From PDF workspace `Generate Quiz` toolbar action → pdf-handoff seed → generator opens with source=Selected text prefilled.
- From a Notebook Note → button "Quiz this note" → generator with source=Notes preselected.
- After results → CTAs: "Save weak concepts as Flashcards", "Open cited pages", "Ask Raman about this".

### 9. UX polish
- Framer-free motion-safe transitions between steps.
- Mobile: bottom-sheet source picker, sticky Generate button.
- Skeletons for history and results.
- Global keyboard help modal (?) inside the runner.
- All buttons meet 44×44 tap targets; focus-visible rings via tokens.

## Technical details
- No DB migration; new fields live in `settings` and `questions` JSON.
- Reuse existing `/api/ai/generate` route — server accepts arbitrary payload under the `quiz` kind.
- Use `useServerFn` semantics via the existing `generateQuiz` client wrapper; no new server route required.
- Files added: `src/components/quiz/source-picker.tsx`, `attempt-runner.tsx`, `results-view.tsx`, `answers/*.tsx`, `src/lib/quiz-prompt.ts`, `src/lib/quiz-grade.ts`, `src/lib/quiz-types.ts`.
- Files edited: `src/routes/_authenticated/ai.quiz-generator.tsx` (full rewrite), `ai.quiz-studio.tsx` (delegate attempt/results to shared components, keep library).
- Existing PDF chunking + `searchPdf` powers the "Study this" recommender.

## Out of scope (future phases)
Multiplayer, leaderboards, achievements, deep analytics dashboards, spaced repetition scheduler, mock-test mode, offline attempt sync.
