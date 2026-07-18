/**
 * Flashcards V4 — memory intelligence layer.
 *
 * Pure, deterministic modules that sit on top of the V3 review flow
 * to make every card feel purposeful. No React, no I/O — imported by
 * `src/components/flashcards/canonical/home.tsx`.
 */

export { deriveRibbon, type Ribbon, type RibbonKind } from "./context";
export {
  buildIntelligentSession,
  type SessionPlan,
  type SessionReason,
} from "./builder";
export { StruggleTracker, type StruggleSignal } from "./struggle";
export { findRelated } from "./related";
export { computeReflection, type Reflection } from "./reflection";
export { GOAL_PRESETS, type GenerationGoal } from "./goals";
