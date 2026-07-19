# Infographics Studio — Phase 4

Learning Integration, Export & Knowledge Intelligence.

Phase 4 turns every infographic into a **living learning object** that is
connected to Notes, Flashcards, Quizzes, Mind Maps, Reader, Learning Memory,
Study Planner, Mock Tests and Raman. No editor code was rewritten; Phase 3
still owns the workspace.

## Modules

| Folder | Purpose |
| --- | --- |
| `learning/artifact.ts` | `InfographicArtifact` metadata, resource + knowledge-node refs, mastery snapshot, pure helpers |
| `learning/study-kit.ts` | One-click "Generate Study Kit" — orchestrates all adapters |
| `knowledge/intelligence.ts` | Classifies chunks (definitions, formulas, processes, exceptions, exam tricks…) |
| `graph/link-resolver.ts` | Pluggable resolver that maps topics → Learning Memory graph refs |
| `revision/spaced-repetition.ts` | SM-2 style adapter, mastery buckets, review scheduling |
| `integration/adapters.ts` | Registry of Notes / Flashcards / Quiz / Mind Map / Reader / Planner / Mock adapters |
| `ai/raman-context.ts` | Deterministic Raman action catalog + grounding context |
| `ai/exam-adapter.ts` | UPSC / RPSC / SSC / JEE / NEET / GATE / CAT terminology + focus |
| `library/index.ts` | Search, view projections, collections |
| `export/engine.ts` | Pluggable export handler registry (PDF/PNG/SVG/PPTX/Markdown/HTML/Notion/JSON/ZIP/print-ready) |
| `sharing/links.ts` | Share-link shapes (public/private/teacher/classroom, QR, read-only) — arch only |
| `analytics/dashboard.ts` | Per-infographic analytics + AI insights |
| `history/timeline.ts` | Recent activity log |
| `notifications/notifier.ts` | Notification shapes + notifier registry |
| `extension-points.future.ts` | Interfaces for teacher dashboards, classroom, collab, presentation, voice, interactive, animation, video, AR/VR — **NOT IMPLEMENTED** |

Barrel: `src/features/infographics/phase4.ts`.

## Design rules

- **No coupling with the editor**: none of these modules import from
  `src/features/infographics/editor/*`. The editor consumes them, never
  the other way round.
- **Adapters are optional**: `getIntegration("notes")` may return
  `undefined`; every consumer must degrade gracefully.
- **All state is a value**: helpers return new artifacts / snapshots;
  no shared mutable stores.
- **AI is grounded**: Raman actions include the artifact context in their
  prompt template — the model never guesses which infographic is active.

## Wiring checklist

1. Route/server-fn calls `registerGraphResolver` with the real Learning
   Memory resolver at boot.
2. Each feature registers its adapter (`registerIntegration("notes", …)`,
   etc.) — usually from that feature's own barrel to avoid Infographics
   importing Notes/Flashcards/etc.
3. Export handlers register lazily on first use to keep initial bundle small.
4. Notifier + Share provider are optional; the UI hides affordances when
   they are absent.
