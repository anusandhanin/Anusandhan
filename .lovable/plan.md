# Quiz Studio Polish — Implementation Plan

Scope covers all 16 items in your brief. Grouping them by area so we ship one coherent surface per pass instead of scattered tweaks.

## 1. Bug fix first (blocker)
**Revision Pack crash — `<CircleCheck />` element-type invalid.**

- I searched the codebase; `CircleCheck` isn't imported anywhere today, so the crash is coming from a path I can't see (either an install/lucide version mismatch, or a dynamic icon lookup). To fix this correctly I need one of:
  - The exact route where you clicked "Revision Pack" (Quiz Studio results screen? Mentor? Quiz completion CTA?), or
  - The full stack trace from the browser console.
- With that I can reproduce in Playwright, patch the icon import (usually `CheckCircle` / `CheckCircle2` in lucide-react — `CircleCheck` was renamed), and add a runtime error boundary around the Revision Pack view so a future icon typo never nukes the page.

## 2. Attempt UX — `src/components/quiz/attempt-runner.tsx`
Single pass on the runner covers items 1, 2, 6, 7, 8, 14, 15, 16:

- **Question palette** (item 1): color-coded chips with legend + live counts (answered / remaining / marked). New `QuestionPalette` subcomponent.
- **Quit Quiz** (item 2): top-bar button → confirm dialog with `Continue / Save & Quit / Discard`. Save writes attempt state; discard sets `status = 'abandoned'`.
- **Question header** (item 6): show `Q x / y · +marks · −negative · difficulty` pill row.
- **Timer mode** (item 7): if `settings.totalTimerSeconds === 0`, render `∞ Untimed` badge, no ticker.
- **Progress bar** (item 8): replace thin indicator with animated `<progress>`-style bar showing % complete.
- **State recovery** (item 14): already partly saved to `ai_quiz_attempts`; add throttled autosave on every answer/mark change + `beforeunload` flush, and resume from `current_index` + `answers` on mount.
- **Mobile polish** (item 15): make palette a bottom sheet under `md`, larger tap targets, sticky footer nav that doesn't overlap.
- **Micro-animations** (item 16): fade/slide between questions, tick animation on select, skeleton loaders.

## 3. Post-quiz experience — `src/components/quiz/results-view.tsx` + `ai.quiz-studio.tsx` ResultsShell
Covers items 9, 10, 11, 12, 13:

- **Motivational result** (item 9): performance label from accuracy bands + a short Raman message generated once via existing `generateExplanation`-style server fn (no new backend).
- **Actionable weak concepts** (item 10): each weak-concept chip opens a popover with "Explain · Practice · Notes · Flashcards · Revision" — each links to the correct existing route with `?topic=` prefill.
- **Review section** (item 11): expand each reviewed row to show your answer, correct answer, explanation, topic tags, correct/wrong badge, and an `Ask Raman about this` button that deep-links to the tutor with question context.
- **Intelligent summary** (item 12): Raman panel with strongest topics, weak topics, suggested next step buttons (Flashcards / Mistakes / Revision Pack / Retry).
- **Auto-generated assets** (item 13): existing "Create Flashcards" and "Revision Pack" buttons become the direct triggers for §4.

## 4. One-click generators (items 3, 4)
Add two helpers in `src/lib/quiz-to-assets.functions.ts`:

- `generateFlashcardsFromQuiz({ attemptId })` — pulls wrong answers + weak concepts, calls existing `generateFlashcards` server fn with a fixed pedagogical prompt, inserts into `ai_flashcards` + `ai_flashcard_decks`, returns the new deck id. Client-side button navigates straight to `/ai/flashcards-studio?deck=<id>`. No config screen.
- `generateRevisionPackFromQuiz({ attemptId })` — calls existing `generateRevisionPack`, persists Markdown to a new row (reuses `ai_notes` with `source_type='revision_pack'`), opens a new `/revision-pack/$id` route that renders the pack and exposes "Download PDF" via the shared `buildRevisionBookletPDF` template already in `src/lib/pdf/`.

Both trigger toast progress → success → auto-open. No prompt/AI-routing changes.

## 5. New route: Revision Pack viewer
`src/routes/_authenticated/revision-pack.$id.tsx`

- Loads the saved pack, renders sections (Summary / Key Concepts / Facts / Tables / Memory Tricks / Confusions / Exam Tips), gives a "Download premium PDF" that reuses `buildRevisionBookletPDF`.
- This is also the crash-safe replacement for the current Mentor "Revision Pack" tab entry point.

## What I will NOT change
- AI generation prompts, model routing, mission engine, backend APIs, learner profile schema, storage.
- The overall Quiz Studio visual identity — polish only, no redesign.

## Open questions before I start coding
1. Do you want me to attempt the CircleCheck fix blind (search-and-replace all `CircleCheck` → `CheckCircle2` + add an error boundary around Revision Pack), or wait for the stack trace so we know we're fixing the real path?
2. For the Revision Pack storage in item 4, is a new row in `ai_notes` (with `source_type='revision_pack'`) fine, or would you rather I add a dedicated `revision_packs` table?
3. For "Quit Without Saving" in item 2 — should that delete the in-progress attempt row entirely, or just mark it `abandoned` so history still shows the attempt?
