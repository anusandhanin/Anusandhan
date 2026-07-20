# Mind Maps V3 — Final Integration Plan

The V3 libraries (`copilot`, `graph`, `heatmap`, `history`, `hub-links`, `types`) and V3 components (`copilot-dock`, `completion-overlay`) already exist. The single route file `src/routes/_authenticated/mind-maps.tsx` (1621 lines) is the canvas host. This plan wires everything in without touching approved V3 modules and without rewriting the route from scratch.

Executed in 5 phases so each phase is independently reviewable and shippable. I will implement phases sequentially in follow-up turns — this message is the plan, not the code.

## Phase 1 — Selection + Copilot Dock wiring (sections 1, 2, 3, 8)

- Introduce a `useSelectedNode` hook inside the route that exposes `{ node, source }` on click, double-click, context menu, and Space/Enter.
- Mount `<CopilotDock />` at the canvas root; feed it the selected node + a `runCopilotAction` callback.
- `runCopilotAction` calls the existing `copilot.ts` helpers, then uses `graph.mergeSubtree(selectedId, subtree)` — never a full regenerate. New nodes fade+slide in via a small `useAnimatedMerge` layout effect.
- Mount `<CompletionOverlay />` bound to the generation state machine (`idle → generating → laying-out → complete`), auto-dismiss on `complete`.
- Story Mode: wire `pathNarration()` into the dock's Explain Path / Narrate Branch / Study Story buttons — no extra AI call when narration already cached.

## Phase 2 — Visual layers: Heatmap, Edges, Confidence, Graph toggle (sections 4, 5, 6, 12, 13)

- Add a `viewMode` state: `mindmap | graph`, `overlay`: `none | heatmap`. Toolbar toggles.
- Node renderer reads `heatmap.colorFor(node)` when overlay=heatmap; falls back to normal palette otherwise.
- Edge renderer reads `edge.relation` and renders label only when `zoom >= 0.75`.
- Confidence badge component (emerald / amber / coral) in node corner; click opens `<SourcePanel />` (new small component under `src/components/mind-maps/v3/source-panel.tsx`) sourced from `node.sources`.
- Knowledge Graph mode swaps layout to force-directed using the same nodes/edges; transition via shared-element positions (framer-motion `layout`).

## Phase 3 — Toolbar, Shortcuts, Voice, Hub links (sections 7, 10, 15, 16)

- Replace flat toolbar with 5 grouped sections: Canvas / View / Study / AI / Export. Extract to `src/components/mind-maps/v3/toolbar.tsx`.
- `useKeyboardShortcuts` hook: Space, Enter, Delete, F, R, H, S, Ctrl+K, ?. `?` opens a shortcut cheatsheet dialog.
- Voice: wire existing parser to `webkitSpeechRecognition`; unsupported → toast + hide mic button.
- Node action menu items dispatch through `hub-links.ts` `openDestination(nodeId, dest)` preserving `{ topic, nodeId, conceptId }` in the URL search params.

## Phase 4 — History, Compare/Merge, Progressive generation (sections 9, 11, 14)

- History drawer: timeline from `history.list()`; actions Restore / Compare / Replay. Replay animates additions chronologically (reuses merge animation from Phase 1).
- Compare/Merge modal: two-step picker (source map → target map) → calls existing `graph.compare` / `graph.merge`, then animated diff overlay.
- Progressive generation: switch the AI call to the streaming variant already present in `copilot.ts` and append branches as chunks arrive.

## Phase 5 — Mobile, Accessibility, Performance, QA (sections 17, 18, 19, 20)

- Mobile: long-press → node bottom sheet (shadcn `Sheet` side="bottom"); Copilot becomes bottom sheet under `md:` breakpoint; ensure 44×44 tap targets; enable pinch/two-finger pan on the canvas wrapper.
- A11y: full tab order, `aria-label` on every icon button, `role="tree"`+`aria-selected` on nodes, `prefers-reduced-motion` disables merge/replay animations, screen-reader-only node summary string.
- Performance: viewport culling (only render nodes with bbox intersecting viewport ± margin), batched setState via `useTransition`, label rendering gated by zoom, RAF-throttled pan/zoom, preserve viewport across incremental merges.
- Final QA pass: search for full-map regenerate calls, duplicate AI requests, purple accents (`purple-`, `#a855f7`, `violet-`), console warnings; run `tsgo`.

## Technical details

### Files to CREATE
- `src/components/mind-maps/v3/source-panel.tsx`
- `src/components/mind-maps/v3/toolbar.tsx`
- `src/components/mind-maps/v3/confidence-badge.tsx`
- `src/components/mind-maps/v3/shortcuts-dialog.tsx`
- `src/components/mind-maps/v3/history-drawer.tsx`
- `src/components/mind-maps/v3/compare-merge-modal.tsx`
- `src/components/mind-maps/v3/node-bottom-sheet.tsx`
- `src/hooks/mind-maps/use-selected-node.ts`
- `src/hooks/mind-maps/use-keyboard-shortcuts.ts`
- `src/hooks/mind-maps/use-animated-merge.ts`
- `src/hooks/mind-maps/use-voice-commands.ts`
- `src/hooks/mind-maps/use-viewport-culling.ts`

### Files to EDIT
- `src/routes/_authenticated/mind-maps.tsx` — mount dock/overlay/toolbar/sheets, wire hooks, replace direct-manipulation regenerate paths with `graph.mergeSubtree`. No rewrite; targeted `line_replace` edits at the toolbar block, node renderer, edge renderer, and generation state machine.

### NOT touched
- Any file under `src/lib/mind-maps/v3/` (approved).
- `copilot-dock.tsx` and `completion-overlay.tsx` (approved).
- Any V2 file (none exist in this repo — V3 is the only implementation).

### Verification per phase
- `tsgo` clean.
- Manual click / double-click / Space on a node opens Copilot with correct context.
- Branch action logs one AI request, not a full-map regenerate.
- Heatmap toggle recolors instantly with no re-layout.
- No `console.warn`/`console.error` in the mind-maps route on load or interaction.

Reply "approve" (or edit any phase) and I'll start Phase 1.
