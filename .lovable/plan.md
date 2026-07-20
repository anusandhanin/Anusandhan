# Mind Maps Integration — Execution Plan

This is a large integration pass across ~15 feature surfaces. To ship it safely without regressions, I'll batch the work into 4 phases and share one foundation layer that every surface reuses. No new Mind Map capabilities — only wiring, entry points, and hardening.

## Phase 0 — Shared foundation (do first, one time)

Create a single integration layer so every surface uses the same primitives — this is what prevents drift and makes the 20 items feasible.

- `src/lib/mind-maps/integration/context.ts` — canonical `MindMapContext` (subject, chapter, concept, nodeId, sessionId, sourceSurface) + `preserveContext()` helper for round-trip navigation (item 16).
- `src/lib/mind-maps/integration/registry.ts` — `findMapFor({ chapterId | conceptId | topicId })`, `hasMapFor()`, `lastEditedAt`, `mastery`, `weakBranches`. Reads from existing mind-maps store; no new persistence.
- `src/lib/mind-maps/integration/actions.ts` — `openMindMap(ctx)`, `generateMindMap(ctx)`, `continueMap(ctx)`, `openAtNode(ctx)`. Single source of truth for CTAs; handles lazy route load.
- `src/components/mind-maps/integration/MindMapEntryPoint.tsx` — one component that renders the right CTA (Open / Generate / Continue) based on registry state. Every surface embeds this instead of inventing its own buttons.
- `src/components/mind-maps/integration/MindMapPreviewCard.tsx` — compact card (thumbnail, last edited, mastery, weak count, Open). Reused by Classroom, Dashboard, Exam Hub, Analytics.
- Lazy import boundary: all entry components use `React.lazy` around the Mind Maps bundle so unrelated routes don't pay for it (item 19).

## Phase 1 — Learning surfaces (items 1, 2, 3, 4, 5, 7)

Wire the entry point into the highest-value flows first.

- Classroom (`classroom.tsx`, chapter panels): render `MindMapEntryPoint` in the "Visual Learning" slot; show preview card when a map exists.
- Reader (`src/components/reader/*`): add "Generate Mind Map" to selection toolbar, paragraph menu, chapter menu, and document menu. After generation, show a toast with "Open Mind Map" rather than navigating.
- Notes (`notes.tsx` + note cards): add single-click "Convert → Mind Map" action.
- Flashcards ↔ Mind Maps: add "View Concept Map" on flashcard decks; add "Generate Flashcards" on mind map node menu. Round-trip via `preserveContext()`.
- Quiz results: add "Open Mind Map" chip on each weak concept, opens map centered on that node.
- Learning memory / concept pages: add "Visual Relationships → Open Mind Map" with auto-zoom to concept.

## Phase 2 — Discovery & orchestration surfaces (items 6, 8, 9, 10, 11, 12)

- Ask Raman: after any topic explanation, append a "Visualize as Mind Map" suggested action; carry conversation context.
- Home Dashboard: add compact "Visual Learning" widget (Continue, Recently edited, Revision due, Maps created, Weakest, Suggested next).
- Global Search: extend the universal search index with maps, nodes, relationships, titles, and recent maps; result click jumps to node.
- Exam Hub: for every syllabus topic row render `MindMapEntryPoint` (Available / Generate).
- Mock Test post-review: auto-detect weak topics → "Generate Revision Mind Map" CTA.
- Revision Planner: recommend maps based on due, weak, upcoming exam, unfinished branches (reads registry + existing revision scheduler; no new scheduler).

## Phase 3 — Ambient, cross-cutting, hardening (items 13, 14, 15, 17, 18, 19, 20)

- Notifications: register 3 non-spammy notification kinds ("not revised in N days", "N weak branches", "generate for today's plan") through the existing notification bus with per-map cooldown.
- Learning Analytics: add "Visual Learning" section with the 7 metrics from existing mind-map telemetry — no new tracking.
- Achievements: register the 7 achievement rules against existing gamification.
- Empty states: audit `contextual-empty.tsx` + workspace empty states, add mind-map suggestions.
- Mobile: verify entry points render in bottom sheets on mobile breakpoints; make CTAs one-handed.
- Performance: verify lazy Mind Maps bundle, dedupe AI requests via existing request coalescer, confirm route code splitting.
- Production QA: typecheck, lint, a11y sweep on the touched surfaces, remove any lingering `/ai/mind-maps` references, keyboard nav on new CTAs, loading + error states.

## Deliverable (final message)

I'll finish with:
- Integration summary per surface (what CTA / widget landed where).
- Files created and modified.
- Bundle-size + perf notes (before/after for the Mind Maps chunk, lazy boundaries).
- Accessibility checklist for the new CTAs.
- Remaining technical debt / deferred items.

## Technical details

- Zero schema changes; zero new AI capabilities. Reuses existing mind-map store, existing AI generation entrypoints, existing search / notifications / analytics / achievements infrastructure.
- All new UI lives under `src/components/mind-maps/integration/*` and `src/lib/mind-maps/integration/*`. Every callsite imports from those two barrels — no inline duplication.
- Type-safe route navigation via TanStack `Link` + `params`; no string-interpolated hrefs.
- `React.lazy` around `MindMapEntryPoint`'s heavy dialog so unrelated routes don't pull the mind-map editor bundle.
- No purple styling; uses existing design tokens (`text-foreground`, `bg-background`, accent tokens).

## Scope discipline

Because the prompt spans 20 items across the whole app, I will not attempt every surface exhaustively in one turn — I'll ship Phase 0 + Phase 1 fully, then Phase 2, then Phase 3, and report per phase. If any surface has ambiguous UX (e.g. exact placement inside Reader's toolbar), I'll match the existing pattern in that file rather than redesigning it.
