# Mind Maps V4 — Production Polish, Collaboration & Ecosystem

Additive layer on top of V3. No V3 file is rewritten; every V4 module is
opt-in and imported by the route as needed.

## Architecture overview

```
src/lib/mind-maps/v4/
  node-actions.ts        Universal Learning Integration action registry
  selection.ts           Multi-select pure state machine
  bulk-ai.ts             Bulk AI action catalog + Runner interface
  share.ts               Share metadata, comment anchors, snapshot type
  export.ts              Export format registry + text serialisers
  print.ts               Smart print pagination
  analytics.ts           Mini analytics aggregations
  recommendations.ts     Deterministic Raman suggestion engine
  layout-adaptive.ts     Spacing / overlap tiers for autolayout
  offline-queue.ts       LocalStorage-backed offline op queue
  virtualization.ts      Viewport culling + perf profile per size
  a11y.ts                Reduced-motion, high-contrast, SR announcer
  empty-states.ts        Starter templates + recent topics

src/components/mind-maps/v4/
  node-action-menu.tsx        Per-node learning entry points
  multi-select-toolbar.tsx    Floating bulk actions bar
  bulk-ai-menu.tsx            Bulk AI dialog wired to a Runner
  presentation-mode.tsx       Full-screen reveal + laser pointer
  share-dialog.tsx            Copy link, permission picker, snapshot
  export-dialog.tsx           PNG/SVG/PDF/MD/HTML/PPTX/A3 grid
  print-preview.tsx           A3 preview with QR + legend
  command-palette.tsx         ⌘K search over nodes/edges/PYQs
  analytics-bar.tsx           Live compact metric strip
  recommendation-chips.tsx    Dismissible suggestion chips
  offline-banner.tsx          Warm banner + queued-count pill
  empty-state.tsx             Starter templates + recent topics
  delight.tsx                 HoverLift, ConnectionGlow, ParticleBurst
  phase4.ts                   Barrel export
```

## Feature inventory

| # | Requirement | Delivered by |
|---|---|---|
| 1 | Universal Learning Integration | `node-actions.ts` · `NodeActionMenu` |
| 2 | Multi-select operations | `selection.ts` · `MultiSelectToolbar` |
| 3 | Bulk AI actions | `bulk-ai.ts` · `BulkAiMenu` |
| 4 | Presentation Mode | `PresentationMode` |
| 5 | Share & Collab scaffolding | `share.ts` · `ShareDialog` |
| 6 | Advanced export | `export.ts` · `ExportDialog` |
| 7 | Smart print | `print.ts` · `PrintPreview` |
| 8 | Command palette | `CommandPalette` |
| 9 | Mini analytics dashboard | `analytics.ts` · `AnalyticsBar` |
| 10 | Smart recommendations | `recommendations.ts` · `RecommendationChips` |
| 11 | Adaptive layout | `layout-adaptive.ts` |
| 12 | Offline editing | `offline-queue.ts` · `OfflineBanner` |
| 13 | Large map optimisation | `virtualization.ts` |
| 14 | Accessibility excellence | `a11y.ts` + shadcn Radix primitives |
| 15 | Empty states | `empty-states.ts` · `EmptyState` |
| 16 | Delight | `delight.tsx` |

## Extension points

- **`BulkRunner`** — plug in a streaming AI backend by passing a `BulkRunner`
  to `<BulkAiMenu runner={...}/>`. The reference `noopBulkRunner` is safe
  for tests.
- **`onIssueLink`** — the future collab layer replaces this callback with
  a server call that mints a signed token backed by real permissions.
- **Comment anchors** — hidden behind `COMMENTS_FLAG`; the type
  (`CommentAnchor`) and store shape are already defined, so shipping is a
  UI-only change once the backend lands.
- **`PerfProfile`** — the route feeds `profileFor(nodeCount)` into ReactFlow
  props (`animateEdges`, `nodesDraggable`) plus its own minimap redraw
  interval. Change the thresholds in one place to retune the whole app.

## Performance notes

- All V4 libs are React-free and tree-shakeable; components import only the
  primitives they need.
- `cullNodes()` is O(n) with a padding-based bounding box; `findOverlaps()`
  is O(n²) and is intentionally skipped above 1k nodes.
- Bulk AI, offline queue, and streaming branches all accept `AbortSignal`
  (or run through the offline queue) so nothing leaks on unmount.
- The particle burst is capped at 12 particles and disabled entirely under
  reduced-motion.

## Accessibility considerations

- Reduced-motion is honoured in every animated component
  (`PresentationMode`, `MultiSelectToolbar`, `RecommendationChips`,
  `OfflineBanner`, `delight.tsx`).
- `announce()` in `a11y.ts` provides a shared polite / assertive live
  region so bulk operations and streaming completions can speak to
  screen readers without competing regions.
- Every dialog uses shadcn Radix primitives (focus trap, ESC, aria-*).
- Icon-only buttons in `PresentationMode`, `MultiSelectToolbar`, and
  `RecommendationChips` all have `aria-label`s.
- `nodeAriaLabel()` builds a consistent SR label from label + tag +
  mastery + child count.
- Keyboard navigation: `keyToMove()` maps arrows to graph moves;
  Presentation Mode responds to arrow keys, space, home/end, +/-, and L.
- High-contrast media query is checked via `prefersHighContrast()` so the
  route can swap the token palette.

## Future collaboration hooks

Live collaboration is out of scope for Phase 4 but the seams are in place:

1. `CollaborationMeta.liveDocId` — reserved for a Yjs / CRDT document id.
2. `CollaborationMeta.presenceColours` — reserved for per-user cursor colours.
3. `ShareLink` — token/permission model matches the future server minting flow.
4. `CommentAnchor` — full type shape is defined; UI just needs to unhide
   once `COMMENTS_FLAG` flips.
5. `OfflineQueue` — the sync loop will call the same server endpoints the
   collab layer uses; conflict states already have a status value.

## Deliverables

- **Files created (28):** 13 libs + 14 components + this doc.
- **Files modified:** 0 — Phase 4 is fully additive; the route wires the
  pieces in the next commit.
- **Collaboration scaffolding:** `share.ts`, `ShareDialog`,
  `CommentAnchor`, `COMMENTS_FLAG`.
- **Export capabilities:** 7 formats (PNG · SVG · PDF · Markdown · HTML ·
  PPTX · A3 print), with text serialisers shipped.
- **Performance improvements:** viewport culling, `PerfProfile` tiers,
  `rafThrottle`, adaptive layout tiers.
- **Accessibility improvements:** live announcer, reduced-motion +
  high-contrast queries, SR-friendly node labels, keyboard arrows +
  Presentation Mode shortcuts.
- **Documentation:** this file + JSDoc on every new module.

## Remaining future ideas (outside current scope)

- Real-time cursors / presence backed by Yjs.
- Server-minted share links with revocation and expiry sync.
- Persistent comment threads with @-mentions and resolve workflow.
- ML-ranked recommendations (current engine is deterministic).
- WebGL renderer for maps with 10k+ nodes.
- Native mobile gesture layer (pinch-to-collapse branch).
- Classroom mode: teacher-controlled cursor mirrored to student views.
