## Raman Quest — v1.0 Foundation Plan

Raman Quest is a large flagship feature. Shipping the full vision (12 game types, full adaptive engine, quest map, escape rooms, multiplayer, seasonal events) in one wave would break the project. This plan lands **Foundation v1**: a real, playable, adaptive Quest engine with a small but complete set of interaction types, wired into existing Anusandhan systems. Everything else becomes v1.1+ against the same contracts.

### What Foundation v1 delivers

A student can:
1. Pick a chapter / PDF / notes / mock / PYQ set.
2. Generate a Quest with Raman.
3. Play a 5–7 room adventure with 3 interaction types shipped end-to-end.
4. See Raman coach between rooms, get a mastery report, and update their concept memory.

Interaction types shipped in v1: **Lightning Match**, **Timeline Builder**, **Classification Challenge** — plus a reused **MCQ Room** (leveraging the existing quiz engine) for Warm-up / Boss. Later waves add Memory Grid, Diagram Builder, Formula Forge, Crossword, Word Sprint, Spot the Mistake, Sequence Builder, Escape Room.

### Architecture (Challenge Engine)

Plug-and-play by design so new challenge types are additive.

```text
src/lib/quest/
  types.ts                 # Quest, Room, Challenge, Attempt, MasteryDelta
  challenge-registry.ts    # register(kind, component, generator, scorer)
  quest-engine.ts          # orchestrator: room progression, hints, retries
  quest-state.ts           # tiny subscribe/getSnapshot store (like workspace)
  quest-persistence.ts     # sessionStorage snapshot + resume
  quest-events.ts          # publishes to learning_events for LKL
  generators/
    from-chapter.functions.ts     # createServerFn — chapter -> Quest
    from-document.functions.ts    # PDF/DOCX/notes -> Quest
    from-mock.functions.ts        # incorrect answers -> Recovery Quest
    from-pyq.functions.ts         # PYQ set -> Quest
  challenges/
    lightning-match.tsx           # Concept ↔ Definition
    timeline-builder.tsx          # order events / steps
    classification.tsx            # drag into buckets
    mcq-room.tsx                  # reuse existing quiz primitives
  adaptive/
    difficulty.ts                 # per-answer difficulty update
    mastery-delta.ts              # map answers -> concept mastery
  raman/
    coach.ts                      # what Raman says between rooms
```

Each challenge exports:
- `kind: ChallengeKind`
- `Component: React.FC<ChallengeProps>` (input + `onSubmit(attempt)`)
- `generate(context, ai): Promise<ChallengePayload>`
- `score(attempt, payload): ChallengeResult` (accuracy, timeMs, hintCount)

The engine only knows the interface; adding Memory Grid = adding one file + one register call.

### Data model (Lovable Cloud)

Three tables, additive, RLS on, standard grants:

- `quest_definitions` — generated quests (source, blueprint JSON of rooms).
- `quest_attempts` — a student's playthrough (state, current room, results, XP, medal).
- `quest_room_results` — per-room accuracy / time / hints for analytics.

Concept-mastery updates flow through existing `user_concept_mastery` + `learning_events`, not a new store. Confidence / retention updates use the existing spaced-repetition writer so the rest of Anusandhan reacts (revision schedule, Raman priorities, mock recommendations).

### Server functions (all `createServerFn` + `requireSupabaseAuth`)

- `generateQuestFromChapter({ chapterId })`
- `generateQuestFromDocument({ documentId })`
- `generateRecoveryQuestFromMock({ attemptId })`
- `startQuestAttempt({ questId })` / `saveQuestProgress` / `submitQuestRoom` / `finishQuest`

Generation uses the AI Gateway (`google/gemini-3-flash-preview` default) with `Output.object` schemas per challenge kind. Prompts and tools stay server-side.

### Routes

- `src/routes/_authenticated/quest.index.tsx` — Quest Hub (available quests, recommended, in-progress).
- `src/routes/_authenticated/quest.$id.tsx` — Player shell (renders active room, Raman rail, progress map).
- `src/routes/_authenticated/quest.$id.report.tsx` — Mastery Report.
- `_authenticated/classroom.$chapter.tsx` — add "Play Quest" CTA that calls `generateQuestFromChapter` then navigates.
- `_authenticated/ai.mock-tests.tsx` — after a mock, offer "Recovery Quest" CTA.
- `_authenticated/ai.notes.tsx` — "Play as Quest" per note/document.

### UI language

Uses the V8 design system exclusively — no new bespoke aesthetic:
- `SectionHeader`, `StatTile`, `TimelineItem`, `ThemedEmptyState`, `ThemedLoader`, `ErrorState`, `MOTION`, `COPY.terms`.
- Warm, distraction-free room canvas on `bg-card`, `text-foreground`; accent gradients derived from existing `--primary`.
- Raman rail reuses the mentor panel style, docked on the right (mobile: bottom sheet).
- Progress map is a horizontal stepper built from `TimelineItem` tones — v1 stays deliberately simple; the "Knowledge Forest / Formula Cave" illustrated map is a later wave with concept art.
- Emotional language pulled from `COPY.microcopy` (add a `quest` namespace: `tryAgain`, `almostThere`, `oneMoreHint`, `greatImprovement`, `youreGettingFaster`).

### Accessibility (v1 non-negotiables)

- Every drag interaction has a keyboard equivalent (Space to pick, Arrows to move, Enter to drop; already the shadcn/dnd-kit pattern).
- Every icon-only control has `aria-label`.
- Reduced-motion respected via `motion-safe:` — quest animations become cross-fades.
- Focus trap only inside modal room dialogs; escape returns to Quest Hub.
- Announces room transitions via `aria-live="polite"`.
- Meets WCAG AA contrast using existing tokens.

### Adaptive intelligence (v1 scope)

Per-answer signals update:
- `challenge_difficulty` (next challenge from the pool)
- `hint_pressure` (Raman offers hints earlier)
- `concept_mastery_delta` (writes to `user_concept_mastery` + `learning_events`)

Retention/revision schedule uses the existing spaced-repetition writer — no new engine.

### Explicitly deferred to v1.1+ (documented, not silently dropped)

Multiplayer, national leaderboards, teacher-hosted events, illustrated quest map ("Knowledge Forest" concept art), Memory Grid, Diagram Builder, Formula Forge, Crossword Studio, Word Sprint, Spot the Mistake, Sequence Builder, Escape Room, Seasonal Events, offline mode. All will slot into the same registry/contract without engine changes.

### Migrations

One SQL migration creating the three tables above with:
- `GRANT SELECT, INSERT, UPDATE, DELETE ... TO authenticated;`
- `GRANT ALL ... TO service_role;`
- `ENABLE ROW LEVEL SECURITY;`
- Policies: `auth.uid() = user_id` on attempts / room-results; quest_definitions readable by owner + any authenticated user who has been assigned it.

### Success gates for Foundation v1

- Generate a quest from a real chapter and play it end-to-end.
- Three interaction types feel tactile and pass keyboard + screen-reader smoke.
- Mastery report writes back to `user_concept_mastery` and `learning_events`.
- Classroom / Mock Tests / Notes each expose a working entry point.
- Typecheck clean, no console errors on the happy path.

### Confirmation questions before I start building

1. **Ship scope**: Approve v1 as scoped above (3 real interaction types + MCQ room + engine + Cloud schema + 3 entry points)? Or narrower (e.g. engine + Lightning Match only, everything else stubs) so it lands even faster?
2. **AI budget**: OK to default generation to `google/gemini-3-flash-preview` (fastest, cheapest for structured extraction), upgrading to `google/gemini-2.5-pro` only for the Boss Challenge? Or force Pro across the board for launch quality?
3. **Illustrated quest map**: Confirm the animated "Knowledge Forest / Formula Cave" map is v1.1 (v1 ships a clean stepper). If you want the illustrated map in v1, I'll add a design-directions step for the map style before coding — art direction is a fork worth making explicit.
