# Infographics Studio — Phase 5

Interactive Infographics & Learning Experiences.

Phase 5 turns every infographic into a **mini learning app**: clickable
nodes, progressive reveal, embedded quizzes, mastery overlay, PYQ heatmap,
adaptive detail, story mode, compare mode, timeline playback, exam lens,
and a dedicated Raman walkthrough — all without redesigning the Phase 3
editor or the Phase 4 learning-artifact layer.

## Modules (`src/features/infographics/interactive/`)

| Folder | Purpose |
| --- | --- |
| `types/` | `InteractiveNode`, `StudyMode`, `RevealMode`, `DetailLevel`, `InteractiveSession` |
| `canvas/controller.ts` | Pure state machine: selection, expand, reveal-next, mode/reveal switches |
| `canvas/detail-level.ts` | Adaptive detail (Beginner → Expert) with pluggable AI transformer |
| `walkthrough/planner.ts` | Ordered step script for Learn / Teach modes |
| `walkthrough/raman.ts` | 6 walkthrough actions grounded on the active node |
| `quiz/micro-quiz.ts` | MCQ / T-F / match / fill / diagram-label / sequence / drag / case + per-node scoring |
| `timeline/playback.ts` | Play/pause/prev/next/seek/speed for historical + process diagrams |
| `animations/presets.ts` | Photosynthesis, CPU scheduling, water cycle, DNA, bubble sort, mitosis… with reduced-motion fallbacks |
| `knowledge/node-graph.ts` | Side-panel payload: definition, prerequisites, related, notes, flashcards, quizzes, PYQs, reader sections |
| `overlay/mastery-overlay.ts` | Green/Yellow/Orange/Red tiers + mistake warnings + 5-star PYQ heatmap |
| `story/narrator.ts` | Narrated visual story (history / biology / economics) |
| `compare/diff.ts` | Two-infographic diff with common/changed/only-left/only-right |
| `exam-lens/lens.ts` | Re-weights nodes for UPSC / NEET / JEE / GATE etc. — composes with detail level |
| `memory/hooks.ts` | Mnemonics / analogies / tricks / visual cues / exam tips |
| `hooks/live-metrics.ts` | Bottom-bar telemetry (progress, time, mastery, quiz, revision due, ETA) |
| `utils/` | A11y preferences, offline snapshot, flashcards-from-nodes |
| `extension-points.future.ts` | Voice, multiplayer, collab annotation, AR, VR, teacher broadcast, animated export, video — **NOT IMPLEMENTED** |

Barrel: `src/features/infographics/interactive/index.ts`.

## Design rules

- **Interaction is state, rendering is UI**. Every controller is a pure
  reducer over serializable state; React/DOM code lives outside this tree.
- **No editor coupling**. Interactive modules import from Phase 4
  (`learning/artifact`, `ai/exam-adapter`, `ai/raman-context`) but never
  from `src/features/infographics/editor/*`.
- **Deterministic seeds, pluggable AI**. `detailLevel`, `memory/hooks`,
  `story/narrator` ship heuristic defaults and expose
  `register*Transformer/Generator/Narrator` for model-backed replacements.
- **Accessibility is first-class**. `utils.A11yPreferences` covers
  high contrast, dyslexia font, reduced motion, scalable text and
  color-blind palettes; animations declare `reducedMotionFallback`.
- **Offline-ready by construction**. `buildOfflineSnapshot` produces a
  self-contained JSON blob a service worker (or IndexedDB) can cache.
- **Performance-aware**. Node graphs are flat + `order`-sorted so the UI
  can virtualize; animations describe frames, not DOM.

## Composition example

```ts
import {
  canvas, walkthrough, quiz, overlay, examLens, liveMetrics,
} from "@/features/infographics/interactive";

const state = canvas.initCanvas(canvas.createSession(artifact), nodes);
const plan  = walkthrough.planWalkthrough(nodes, { includeQuestions: true });
const marks = overlay.overlayAll(nodes, conceptStats);
const lens  = examLens.lensFor(nodes, artifact.exam);
const bar   = liveMetrics.computeMetrics({ ...ctx });
```

## Future work

Everything under `extension-points.future.ts` is interface-only. Voice
walkthroughs, multiplayer study rooms, AR/VR, live teacher broadcasts and
animated video exports each get a typed contract so future phases can
register providers without touching this tree.
