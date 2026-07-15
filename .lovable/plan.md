# Universal Learning Session — Quizlet-Grade Engagement, Anusandhan-Native

A single continuous "Learn → Understand → Practice → Master → Revise" journey layered **on top** of existing Notes, Flashcards, Quiz, PYQ, Mock, Reader, and Raman Quest. No new tables, no route removals, no design-system changes. All new AI via existing Lovable AI Gateway (`google/gemini-3-flash-preview`). All persistence reuses `raman_user_memory`, `mistakes`, `answer_confidence`, `user_concept_mastery`, `learning_sessions`, `learning_events`, `quest_*`.

## Guarantees

- Additive only. Existing routes, components, providers, schema, auth, motion tokens, typography, a11y all preserved.
- No renames, no deletions, no schema migrations in Waves 1–3. Wave 4 only adds optional presets JSON to `user_kv_store` (existing table).
- Every new surface has a reduced-motion path, keyboard nav, ARIA labels, and visible focus rings.
- Every new AI call is server-only via `createServerFn`.

## Wave 1 — Session Kernel + Living Progress

The engine that makes every activity feel like one guided journey.

**New lib (pure, no I/O):**
- `src/lib/session/types.ts` — `SessionGoal` ('learn' | 'memorize' | 'quick-revise' | 'practice' | 'exam-prep' | 'fix-weak' | 'last-minute' | 'confidence'), `SessionPhase` ('prepare' | 'learn' | 'practice' | 'review' | 'reflect' | 'next'), `SessionState`, `SessionEvent`.
- `src/lib/session/goals.ts` — goal → difficulty/spacing/hint policy mapping.
- `src/lib/session/adaptive.ts` — pure `nextStep(history, goal)` producing Easy → Medium → Wrong → reinforce → Hard → PYQ ladder. Reuses existing `computeTempo` from `quest/adaptation.ts`.
- `src/lib/session/mistake-intelligence.ts` — derives cluster labels ("You've confused Directive Principles with Fundamental Rights 3 times") from existing `mistakes` + `concept_edges` rows.
- `src/lib/session/next-action.ts` — pure recommender returning one `NextAction` (Continue / Revise Weak / PYQ / Flashcards / Mistakes / Mock / Notes).

**New components:**
- `src/components/session/session-shell.tsx` — universal container with phases; exposes `useSessionController()`.
- `src/components/session/goal-picker.tsx` — 8 goal chips shown before start.
- `src/components/session/living-progress.tsx` — replaces static % with mission bar ("Notes ✔ · Quiz 7/10 · Flashcards 15/20 · ~18 min left"). Animated with existing `animate-fade-in` / progress token.
- `src/components/session/focus-mode.tsx` — hides chrome; shows Question, Progress, Timer, Hints, Ask Raman, Exit.
- `src/components/session/confidence-prompt.tsx` — post-answer 3-button ("Very confident / Somewhat / Guess") writing to `answer_confidence`.
- `src/components/session/interactive-explanation.tsx` — Correct → Why → Misconception → Trick → Related → Ask Raman → Flashcard → Notes → Mind Map actions (all wired to existing routes/handlers).
- `src/components/session/session-complete.tsx` — rich reward card (time, accuracy, XP, strongest/weakest, confidence, retention, recommended revision, next chapter + duration).
- `src/components/session/next-action-card.tsx` — single Raman-chosen CTA rendered at end.
- `src/components/session/continue-with-raman.tsx` — resume card ("Yesterday you completed 73% of Photosynthesis…"), sourced from `raman_user_memory` + `learning_sessions`.

**Server functions (all `createServerFn`, auth via `requireSupabaseAuth`):**
- `src/lib/session/session.functions.ts` — `startSession`, `recordSessionEvent`, `completeSession`, `getResumePoint`, `getNextAction`. All read/write existing tables only.
- `src/lib/session/explain.functions.ts` — `explainMistake({questionId, chosen, correct})` → Gemini call returning structured `{why, misconception, trick, related}`.

**Integration (opt-in, non-breaking):** each existing tool gets a "Start as Learning Session" secondary button that mounts `<SessionShell>` around its current UI. Direct usage of Notes/Flashcards/Quiz/PYQ pages continues to work unchanged.

## Wave 2 — Adaptive Practice + Test Studio

**Adaptive engine surfaces:**
- Wire `adaptive.nextStep` into Quiz + PYQ + Flashcards session mode. Existing components untouched; new `session-quiz-runner.tsx`, `session-flashcard-runner.tsx`, `session-pyq-runner.tsx` wrap them and drive question order.
- `mistake-intelligence` surfaced in Continue-with-Raman card and Session Complete "Weak Areas" section.

**Test Studio (new route, additive):**
- `src/routes/_authenticated/test-studio.index.tsx` — builder UI: count, difficulty (Easy/Medium/Hard/Adaptive), types (MCQ, MSQ, A/R, Statement, T/F, Numerical, Case, Match, PYQ), timer, negative marking, exam mode, instant feedback, shuffle, topic/concept selection, Bloom levels, difficulty distribution.
- `src/routes/_authenticated/test-studio.run.$id.tsx` — runner in Focus Mode.
- `src/routes/_authenticated/test-studio.review.$id.tsx` — rich review: topic/concept accuracy, confidence, speed, mistakes, weak areas, recommended revision, next practice, Flashcards Generated / Notes Generated / Mind Map / Ask Raman / Practice Weak buttons.
- `src/lib/test-studio/blueprint.ts` — pure builder producing question set from existing `questions`, `pyq_questions`, `document_questions` tables.
- Presets stored per-user in `user_kv_store` (namespace `test-studio.presets`).

## Wave 3 — Journey, Heatmap, Timeline, Companion Nudges

- `src/components/journey/learning-heatmap.tsx` — 5-state (Mastered/Learning/Review/Weak/Untouched) grid derived from `user_concept_mastery`. Reusable at Subject / Chapter / Concept / Exam-readiness scope.
- `src/components/journey/study-timeline.tsx` — reads `learning_events` and renders "Opened → Read Notes → Flashcards → Quiz → Asked Raman → Reviewed → Revised → Mastered" trail.
- `src/components/journey/streak-panel.tsx` — additive over existing `user_streaks`; adds Concept-mastery / Revision / Mock / Perfect-session streaks (derived, no schema change).
- `src/components/companion/raman-nudges.tsx` — subtle, dismissible, contextual ("25 min in — take a 3-min break", "You know theory, let's practice", "3 weak concepts remain"). Rate-limited via `raman_user_memory`.
- Mount points: `dashboard/index`, `classroom/index`, `notes/index`, `pdf-reader`, `mock-tests/index`, `quest/index`. Each mount is behind a small feature flag (`user_kv_store` key `session.enabled`, default true) so it can be turned off per user without code changes.

## Wave 4 — Polish, Analytics, Motion, A11y Pass

- Micro-animations only using existing tokens: progress fill, correct-pulse, XP counter, minimal confetti on Concept Mastered / Perfect Session, card elevation on hover, focus transitions.
- Full `prefers-reduced-motion` audit on new surfaces.
- Keyboard: all runners navigable via 1–9 for options, Enter to submit, `?` for hints, `Esc` to exit Focus Mode.
- Analytics: emit `raman_analytics_events` for session_start / phase_change / confidence / mistake_cluster / next_action_taken / session_complete. No new tables.
- `tsgo` clean + Playwright smoke on Session start → answer → explanation → complete → next-action.

## Technical Notes (for engineers)

- Server functions in `*.functions.ts` under `src/lib/session/` and `src/lib/test-studio/`. Never import `client.server` at module scope.
- All new AI calls: `google/gemini-3-flash-preview` via existing `createLovableAiGatewayProvider` helper.
- Reused tables: `learning_sessions`, `learning_events`, `mistakes`, `answer_confidence`, `user_concept_mastery`, `concept_edges`, `raman_user_memory`, `raman_analytics_events`, `user_streaks`, `xp_events`, `user_kv_store`, `questions`, `pyq_questions`, `document_questions`, `quest_*`.
- Zero edits to: `src/integrations/supabase/*`, existing routes, existing tools' internal components. Integration points wrap, never replace.
- Route additions only: `/test-studio`, `/test-studio/run/$id`, `/test-studio/review/$id`. No renames.

## Verification per wave

`tsgo` clean · preview smoke of the new surface · reduced-motion + keyboard pass · existing tools still render unchanged when Session mode is off.

## Explicitly deferred (call out, don't build)

Multiplayer study, teacher-hosted sessions, native mobile widgets, cross-device handoff, offline mode, voice-driven Raman. Modular architecture keeps these open.
