# Session OS Integration Pattern (Reference)

This document is the canonical template for wiring any learning surface
(Quiz, Flashcards, PYQ, Reader, Chapter Practice, Revision, Daily
Mission, Mock Test) into the Session OS. The **Quiz Generator** is the
reference implementation — every other surface should follow this
exact template with a thin adapter and a `<LearningLauncher>` mount.

## Architecture

```
Feature UI (renders questions, submits answers)
    │
    ├── LearningItem adapter (pure)  ← ONE per surface
    │
    ▼
LearningLauncher  ← the single gateway
    │  · detects snapshot → offers Resume
    │  · picks a Session Profile (adaptive / quiz / flashcards / reader / revision / exam)
    │  · opens SessionShell
    │
    ▼
SessionShell
    │  · GoalPicker → FocusMode
    │  · SessionProvider (context for every descendant)
    │  · LivingProgress · RamanCoachInline
    │  · InteractiveExplanation · ConfidencePrompt
    │  · SessionComplete (retention, confidence 2x2, export, share)
    │  · Snapshot persistence · Event bus publish
    │
    ▼
Session Controller
    · adaptive sequencing (Easy → Medium → Wrong → Reinforce → Hard → PYQ)
    · mistake clustering · confidence intelligence
    · XP · timeline events · next action
```

## Responsibilities (do NOT mix)

| Concern                | Owner                        |
| ---------------------- | ---------------------------- |
| Rendering questions    | Feature UI                   |
| Answer submission UI   | Feature UI                   |
| Timers (per question)  | Feature UI (if surface-specific) |
| Progress bar           | `LivingProgress` (Session OS) |
| Adaptive sequencing    | Session Controller           |
| Confidence prompt      | `ConfidencePrompt` (Session OS) |
| Explanation UI         | `InteractiveExplanation`      |
| Completion screen      | `SessionComplete`             |
| Resume banner          | `ContinueWithRaman` via Launcher |
| Coach nudges           | `RamanCoachInline`            |
| Timeline / Heatmap     | Event bus + existing engines  |
| Analytics              | SessionProvider events only   |

Any feature that duplicates a Session OS concern is a bug.

## Integration checklist (3 steps)

1. **Write a pure adapter** in `src/lib/session/adapters/<surface>.ts`
   exporting `<surface>ToLearningItems(payload) → LearningItem[]`.
2. **Mount `<LearningLauncher>`** on the surface's launch site:

   ```tsx
   <LearningLauncher
     source="quiz"          // or flashcards | pyq | reader | chapter | mission | mock | revision
     profile="quiz"          // optional; default derived from source
     scopeLabel={payload.title}
     chapterId={chapterId}
     examId={examId}
     items={items}
   />
   ```
3. **Let the runner call the controller** (via `useSession()` from
   `@/lib/session/session-context`) for `recordAnswer(...)` and
   `complete()`. Do NOT re-implement completion or progress.

## LearningLauncher usage

Props:

- `source` — `quiz | flashcards | pyq | reader | chapter | mission | mock | revision | test-studio`
- `items` — `LearningItem[]` from your adapter
- `scopeLabel` — human-readable scope title (used for resume matching)
- `scopeKind` — optional; defaults per source
- `profile` — optional override; otherwise resolved from `source`
- `goal` — optional starting goal; otherwise from profile
- `chapterId`, `examId` — optional context passthrough for analytics

Resume behavior: if a snapshot exists whose `scope.label` matches
`scopeLabel`, Launcher renders `<ContinueWithRaman>` instead of a
Start button; a secondary link lets the user start fresh.

## LearningItem adapter rules

- Pure functions. No I/O, no React, no Supabase.
- Never mutate the source payload.
- Preserve `explanation`, `tags`, and any surface-specific data under
  `metadata` (e.g. `metadata.kind`, `metadata.pairs`, `metadata.hint`).
- Normalize difficulty to `easy | medium | hard | pyq`.
- Normalize `questionType` to the canonical union in `learning-item.ts`.

## Common mistakes

- ❌ Rebuilding an "explanation panel" in the feature — use
  `InteractiveExplanation`.
- ❌ A feature-owned completion screen — use `SessionComplete`.
- ❌ Emitting analytics from the feature — analytics must originate
  from `SessionProvider` / `learning-bus` so the timeline and heatmap
  stay consistent.
- ❌ Fanning out to Notes/Flashcards/Mind Map/Revision directly —
  publish on `learning-bus`; subscribers react.
- ❌ Adding a resume banner inside the feature — Launcher owns it.
- ❌ Passing full backend records into `items`; always adapt first.

## Best practices

- Memoize the adapter output: `useMemo(() => quizToLearningItems(payload), [payload])`.
- Keep the runner presentational; hoist state into the controller via
  `useSession()`.
- Reserve `profile="exam"` for Mock Tests: it disables coach, hints,
  adaptive, and confidence for true exam conditions. All others should
  use the default profile derived from `source`.
- For long sessions, respect `prefers-reduced-motion` on any custom
  animations you add inside the runner.

## Reference — Quiz Generator

See:
- Adapter: `src/lib/session/adapters/quiz.ts`
- Mount: `src/routes/_authenticated/ai.quiz-generator.tsx` (Ready panel on step 3)
- Runner (legacy standalone path remains untouched):
  `/ai/quiz-studio?quiz=<id>` continues to work.
