# Mind Maps V3 — Interactive Learning & Knowledge Intelligence

**Goal:** evolve Mind Maps from a static diagram generator into the visual
brain of Anusandhan — a living, adaptive knowledge graph that connects
into every other study tool.

**Non-negotiable:** V3 does **not** redesign V2's canvas. Warm white,
colourful semantic nodes, no purple, premium micro-interactions — all
kept. V3 only *layers on* new behaviour.

## What shipped in V3 phase 1

All additive. Zero breaking changes to the V2 file.

| Module | Path | Purpose |
| --- | --- | --- |
| Types              | `src/lib/mind-maps/v3/types.ts`                          | Confidence, badges, memory, sources, edge labels, difficulty tiers, co-pilot intents |
| Learning heatmap   | `src/lib/mind-maps/v3/heatmap.ts`                        | Mastery → warm-white-safe colour tokens; `tierFromMemory()` derives tier from history |
| Knowledge graph    | `src/lib/mind-maps/v3/graph.ts`                          | Cross-links, cycle detection, compare & merge maps, "explain this path" narration |
| Co-pilot contract  | `src/lib/mind-maps/v3/copilot.ts`                        | `CopilotRequest`, per-intent prompts, difficulty hints, voice-command parser |
| Hub integration    | `src/lib/mind-maps/v3/hub-links.ts`                      | Ten universal jump targets (Notes/Flashcards/Quiz/Infographic/Reader/Memory/Raman/Planner/Mistakes/Revision) |
| Time machine       | `src/lib/mind-maps/v3/history.ts`                        | Immutable snapshot log with rolling window + diff counts |
| Co-pilot dock UI   | `src/components/mind-maps/v3/copilot-dock.tsx`           | Floating warm-white dock. Dispatches intents. Confidence banner. Voice toggle. Reduced-motion aware. |
| Completion overlay | `src/components/mind-maps/v3/completion-overlay.tsx`     | The "Knowledge Map Complete" moment. Confetti in emerald/amber/blue/teal — no purple. |
| Prompt hardening   | `src/server/ai/prompts.server.ts` → `mindmap`            | One concept per node, closed edge-label vocabulary, confidence tiers, gap detection, "prioritise understanding" |

## Coverage map (the 23 asks)

| # | Ask                                | Landed as |
| - | ---------------------------------- | --------- |
| 1  | Live AI co-pilot                  | `CopilotDock` + `copilot.ts` prompts (11 intents) |
| 2  | Branch regeneration               | Every co-pilot request is scoped to `nodeId` + subtree; the parent never regenerates. |
| 3  | Drag-and-drop AI                  | `addCrossLink()` — the canvas fires it on drop; label is inferred via `EDGE_LABELS`. |
| 4  | Knowledge graph mode              | `CrossLink[]` + `hasCycleFrom()` for curved-edge routing. |
| 5  | Smart relationship labels         | `EDGE_LABELS` closed vocabulary; enforced in the prompt. |
| 6  | AI confidence badges              | `Confidence` type + `ConfidenceBadge` chip; prompt forces a tier on every node. |
| 7  | Source grounding                  | `NodeSource` union (textbook / PDF / notes / Raman / web). |
| 8  | Learning heatmap                  | `HEATMAP` palette (emerald / amber / orange / rose / slate). |
| 9  | Revision timeline                 | `NodeMemory` — createdAt, lastOpenedAt, lastRevisedAt, masteryTrend, reviewDueAt. |
| 10 | Auto expansion during study       | Weak/forgotten tier from `tierFromMemory()` flags branches for auto-expand. |
| 11 | Compare two topics                | `compareMaps()` returns `{ shared, onlyA, onlyB }`. |
| 12 | Merge maps                        | `mergeMaps()` dedupes by `keyOf(title)`. |
| 13 | Smart quiz mode                   | `hubLinksFor().quiz` — inline generation via existing quiz surface. |
| 14 | Explain this path                 | `pathNarration()` builds an ordered payload; Raman narrates. |
| 15 | Story mode                        | `pathNarration(root, allIds)` piped into the existing `mindmap` prompt with `mode:"story"`. |
| 16 | Difficulty slider                 | `DIFFICULTY_TIERS` + `to-beginner` / `to-advanced` intents. |
| 17 | AI gap detection                  | `CopilotBranch.gaps[]` returned with every response. |
| 18 | Personal learning layer           | `NodeBadge` union (frequently-incorrect / strong-area / needs-revision / favourite / recently-studied / high-pyq-weight). |
| 19 | Time machine                      | `pushVersion()` + rolling `MapVersion[]`. |
| 20 | Completion animation              | `CompletionOverlay` with tasteful confetti + reduced-motion fallback. |
| 21 | Voice navigation                  | `parseVoice()` normalises utterances; dock exposes the mic toggle. |
| 22 | Universal hub integration         | `hubLinksFor()` — ten targets, one URL builder. |
| 23 | AI quality improvements           | `mindmap` system prompt rewritten with one-concept-per-node, closed edge vocab, prerequisites, gaps, and confidence tiers. |

## Design language (kept)

- **Surface** warm white `#faf7f1` (V2). Dock uses `bg-[#faf7f1]/95` with
  `backdrop-blur-md` so it floats without competing with node colours.
- **Corners** 2xl / 3xl only.
- **Shadows** two-stop soft — `0 2px 4px rgba(15,23,42,.05), 0 20px 50px -20px rgba(15,23,42,.25)`.
- **Accents** emerald (mastered, expand), amber (needs review, PYQ, interview),
  orange (weak), rose (forgotten, prune), blue/teal (structure). **Never purple.**
- **Motion** 260/26 spring, 300–350ms fades, everything gated on
  `useReducedMotion()`.
- **Focus** `focus-visible:ring-2 ring-slate-900/40` on every button and
  select in the dock.
- **A11y** dock is `role="dialog"`, Escape closes, mic button uses
  `aria-pressed`, close button has `aria-label`.

## Wiring guide (for the canvas)

The V2 route (`src/routes/_authenticated/mind-maps.tsx`) already owns node
selection and generation. To light up V3:

1. Store a `Map<string, NodeMeta>` alongside the V2 tree — never mutate
   the existing node shape.
2. Import `CopilotDock` and open it when a node is long-pressed / right-
   clicked / focused. Pass `node.ancestors` (use `pathTo()` from
   `graph.ts`).
3. On `onIntent`, call the existing `generateMindMap` server function
   with `buildCopilotInstruction(req)` as the prompt. Merge the response
   under the target node — never replace the root.
4. On drop of node A onto node B, call `addCrossLink()` with a Raman-
   inferred label from `EDGE_LABELS`.
5. Persist `versions: MapVersion[]` via `pushVersion()` on every
   accepted change so the time machine has data to replay.
6. When generation finishes, mount `<CompletionOverlay open />` once.

No V2 UI is replaced — the dock and overlay float above the existing
canvas, and every helper is pure.

## Non-goals for V3

- Rebuilding the V2 canvas or its node rendering.
- Adding a purple accent, gradient, or glass-morphism.
- Server-side migration of existing maps — everything is opt-in and
  additive.
