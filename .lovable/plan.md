# Phase 3 — Premium Studio Heroes

Goal: turn 5 studio pages into workspace-grade experiences without touching business logic, routes, backend, or DB. Everything is additive and reuses the Universal Motion System.

## Guardrails

- No route/API/schema changes.
- All existing components, streams, React Flow instances, editors, and Raman pipelines stay wired exactly as they are — the new hero surfaces mount **above/around** them, never replace them.
- Reuse `src/components/feature-board/animations/primitives.tsx` (Floating, Pulse, DrawPath, Morph, ProgressFill, Rotating). No new animation kits.
- All personalization data comes from existing hooks/registries (RC6 mastery, learning-graph, mind-map registry, learning-hub snapshot, planner state). No new fetching layers.

## Shared foundation (new)

`src/components/studio-hero/` — one primitive family reused by every studio page:

- `StudioHeroShell.tsx` — full-bleed canvas with left rail / center stage / right rail slots, soft gradient wash, glass surface tokens.
- `StudioStatChip.tsx` — small animated stat pill ("127 concepts mastered", count-up via existing `Morph`).
- `StudioRail.tsx` — reusable left/right rail container (starters, quick actions, recent items).
- `StudioContextLine.tsx` — one-line "Continue Environmental Chemistry" / "Last conversation: Acid Rain" personalization strip.
- `use-studio-personalization.ts` — thin selector that reads from existing stores (learning-graph, RC6 mastery, mind-map registry, planner, raman conversation memory) and exposes typed slices per studio.

All tokens read from existing CSS variables; no new palette.

## Per-page work

### 1. Mind Maps — Living Knowledge Graph Hero
File: `src/routes/_authenticated/mind-maps.tsx` + new `src/components/mind-maps/hero/LivingGraphHero.tsx`.
- The existing React Flow experience stays as the primary workspace below.
- New hero: a **decorative React Flow instance** rendered above the fold with `panOnDrag={false}`, `zoomOnScroll={false}`, using the user's most-recent map (or a curated demo graph) as data. Slow camera drift via `setCenter` on an interval; edges use `DrawPath`; nodes fade+scale in staggered; selected/hot node gets `Pulse` halo.
- "Generate Mind Map" CTA lifts into the graph canvas as a floating action node, plus a compact input chip anchored top-center.
- Stat chips: `${totalMapsCreated()} maps`, `${masteredConceptCount} concepts mastered`, `${revisionDueCount} due for revision` from existing registry.

### 2. Infographics — Visual Design Studio Hero
File: `src/routes/_authenticated/infographics.tsx` + new `src/features/infographics/hero/DesignStudioHero.tsx`.
- Keep current animated board as the visual centerpiece.
- Wrap it in a studio frame: left rail shows template thumbnails morphing between layouts (Morph + Stagger), right rail shows a shrinking "print preview" card scaling in and out, top strip shows animated color palette dots cycling.
- Stat chips: recent visual notes count, most-used template, last export.

### 3. Ask Raman — Conversation Workspace
File: `src/routes/_authenticated/raman.index.tsx` + new `src/components/raman/workspace/ConversationWorkspace.tsx`.
- Biggest visual change but zero pipeline change — the existing chat surface / suggested actions / context bridge all mount inside the new 3-column shell.
- Left rail: conversation starters (from existing `SuggestedActions`), recent chats (from `conversation-memory`), suggested prompts.
- Middle: existing chat surface, with a new idle-state hero — animated Raman glyph (Floating + Pulse + Rotating auras), reasoning-path DrawPath lines, subtle knowledge-graph particles when idle. When a message is streaming, the idle art fades out.
- Right rail: existing upload image / PDF / voice actions grouped into one panel + "Recent documents" from raman uploads registry + Quick Actions.
- Context line: "Last conversation: {title}" from conversation memory.

### 4. Learning Hub — Learning Command Center
File: `src/routes/_authenticated/learning.tsx` + new `src/features/learning-hub/hero/CommandCenterHero.tsx`.
- Above-the-fold command center that reads from existing learning-hub snapshot + RC6 + mind-map registry:
  - Recent subjects (chips)
  - Continue Learning card (existing continue resolver)
  - Today's Goal ring (ProgressFill)
  - Mastery mini-heatmap (existing heatmap component in compact mode)
  - Upcoming Revision list
  - Learning streak counter
  - Animated roadmap strip (DrawPath through today's milestones)
  - Knowledge graph mini-viz (reuse learning-graph snapshot, 12 nodes max)
- Rest of the existing Learning Hub page renders below unchanged.

### 5. Planner — Mission Control
File: `src/routes/_authenticated/planner.tsx` + new `src/components/planner/mission-control/MissionControlHero.tsx`.
- Command-center layout: large horizontal timeline (today's blocks with schedule animations), focus timer pill, upcoming tasks list, streak badge, completion ring (ProgressFill), floating calendar preview widget.
- Reads today's plan / streak / completion % from existing planner store; no new data.
- Existing planner UI mounts below.

## Motion language (shared)

Every new component composes exclusively from `feature-board/animations/primitives`:
- entrance: Stagger + Floating
- state change: Morph
- progress: ProgressFill
- links/edges: DrawPath
- attention: Pulse
- ambient: Rotating

Reduced-motion is respected via each primitive's existing `useReducedMotion` hook.

## Delivery order

Because the surface area is large, I'll ship in this order and stop for feedback after each so nothing regresses:

1. Shared `studio-hero/` foundation + personalization hook.
2. Mind Maps Living Graph Hero (flagship — validates the pattern).
3. Ask Raman Conversation Workspace (highest visual impact).
4. Learning Hub Command Center.
5. Infographics Design Studio Hero.
6. Planner Mission Control.

## Out of scope (explicit)

- No new capabilities, no new routes, no schema, no new AI prompts, no new backend calls.
- Studio internals (React Flow config, chat streaming, infographic editor, planner CRUD) are untouched.
- No changes to the standard `FeaturePageHero` used by conventional pages.

## Verification per step

Typecheck after each page. Visual check via preview screenshot for Mind Maps + Raman (the two with the most motion).

Confirm and I'll start with step 1 (shared foundation) and step 2 (Mind Maps Living Graph Hero) in the same turn.
