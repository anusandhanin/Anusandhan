# Raman Studio — Architecture & Release Notes

Raman Studio is the AI learning operating system inside Anusandhan. It packages
conversation, artifacts, coaching, and study sessions behind one warm-white
Studio surface.

## Architecture

```
src/routes/_authenticated/ask-raman.tsx        Route shell + orchestration
src/components/ask-raman/
  hero/                                        Living Constellation hero
  empty-canvas.tsx                             First-run prompt gallery
  answer-document.tsx / message-footer.tsx     Streamed reply surface
  universal-action-bar.tsx                     Learning actions
  artifact-sidebar.tsx / inline-artifact.tsx   Generated notes/cards/mocks
  intelligence/*                               Context chips, sources, memory
  coach/*                                      Coach panel, next step, session
  skeletons.tsx / error-fallback.tsx           Loading + error primitives
  shortcuts-dialog.tsx                         Keyboard help
src/lib/ask-raman/
  artifacts.ts, generators.ts                  Artifact store + builders
  intelligence.ts                              Confidence, context, follow-ups
  conversation-memory.ts                       Timeline + workspace state
  learning-memory.ts                           Cross-thread concept mastery
  coach.ts                                     Snapshot, next-step, milestones
  study-session.ts                             Learn → Practice → Revise → Test
  analytics.ts                                 Event emitter
```

## Feature inventory

- Living Constellation hero with personalized context.
- Empty conversation canvas with 12-card prompt gallery + upload zone.
- Streamed answers with citations, confidence badges, and explainer surface.
- Universal Action Bar (Notes, Flashcards, Mind Map, Quiz, Mock, Bookmark).
- Artifact sidebar with persistence and inline artifact previews.
- Context chips, source panel, related concepts, adaptive follow-ups.
- Conversation memory, learning timeline, search, weak-concept awareness.
- Learning Coach panel (streak, mastery, revision due, weak/strong areas).
- Smart Next Step, Learning Gap detection, Revision Coach, Exam Awareness.
- Difficulty switch (Beginner → Advanced) that regenerates only the answer.
- Study Session Mode with phased timer + wrap-up dialog and Notes export.
- Milestone toasts, motivation strip, personal insights.
- Global keyboard shortcuts + `?` help sheet.
- Analytics event emitter (`trackRaman`) for downstream dashboards.

## Shared Studio components

Raman uses the platform's `AppShell`, `PageCanvas`, and StudioHero foundations.
Coach + intelligence widgets are internal to Raman; other studios should import
`StudioHeroShell`, `StudioRail`, `StudioStatChip`, and `StudioContextLine`
directly.

## Accessibility

- Every interactive control has an ARIA label or visible text.
- `motion-safe:` gates all decorative animation; `prefers-reduced-motion` is
  respected globally (see `src/styles.css`).
- Coach panel and dialogs are keyboard reachable, with focus rings.
- Live regions announce streaming state and analyzing state.
- Color pairs use semantic tokens; no purple accents remain.

## Performance

- Coach panel is `React.lazy` behind a Suspense skeleton.
- Intelligence snapshots are memoized on memory/artifacts/messages.
- Skeletons match final layouts to avoid hydration jumps.
- Route-level code splitting is default (TanStack auto-split).
- Streaming rendering keeps the composer interactive; scroll is anchored to
  bottom while `status === "streaming"` only if the user is already there.

## Extension points

- Register a new analytics sink with `onRamanEvent(fn)`.
- Add coach heuristics inside `src/lib/ask-raman/coach.ts` — pure functions.
- Add new artifact kinds in `src/lib/ask-raman/generators.ts`.
- Add new prompt gallery cards inside `empty-canvas.tsx`.

## Known limitations

- Voice input relies on the browser Web Speech API (no fallback offline).
- Coach heuristics are on-device — no server-side mastery model yet.
- Milestone toasts show one at a time to avoid overwhelm.

## Future enhancements (non-blocking)

- Server-side mastery aggregation across devices.
- Coach recommendations tuned by exam calendar proximity.
- Optional voice-mode responses.
