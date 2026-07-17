/**
 * RC8 — Adaptive Learning Orchestration: public surface.
 *
 * A small, additive layer that composes RC6 (learning graph, mastery,
 * readiness, cross-feature bus) and RC7 (continuity, next-step,
 * completion vocabulary) into ONE orchestration entrypoint.
 *
 * Import rules for surfaces (Home, Classroom, Raman, Exam Hub, Mock,
 * Revision, Profile):
 *   - Never invent local ranking logic. Call `orchestrate()` or
 *     `recommendActions()` / `nextAction()`.
 *   - Never write to continuity directly for cross-feature events —
 *     emit via `emitCrossFeature` and let `installContextBroadcast()`
 *     translate.
 *   - Never craft nudge copy inline. Use `nudgeCopy()` so tone stays
 *     consistent and guilt-free.
 */
export * from "./types";
export { recommendActions, nextAction } from "./recommendation";
export { computeHomeLayout, shouldShowSection } from "./home-sections";
export { adaptMission, type AdaptedMission, type BaselineMission, type AdaptationReason } from "./mission-adapter";
export { detectMilestones, completionMilestone, type Milestone, type MilestoneKind, type MilestoneInput } from "./celebrations";
export { nudgeCopy, type NudgeKind, type NudgeInput } from "./guidance";
export {
  installContextBroadcast,
  onRecommendationInvalidated,
  recentMemory,
} from "./context-broadcast";
export { orchestrate, type OrchestrationResult, type OrchestrateInput } from "./orchestrator";
export { RC8Provider, useOrchestration } from "./react";
export { onRC8Event, logRC8, rc8Track, type RC8Event, type RC8EventName } from "./telemetry";
