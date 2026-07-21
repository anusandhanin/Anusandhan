/**
 * Unified Intelligence — public surface.
 *
 * ONE facade every surface should import. Composes RC6, RC8,
 * learning-timeline, learning-object, ask-raman modules. Additive:
 * no schema migrations, no page redesigns, no duplicated logic.
 *
 * Rules for consumers:
 *   - Never invent local mastery / recommendation / notification
 *     math. Import from here.
 *   - Emit cross-feature events via `emitCrossFeature` (RC6) so
 *     everything downstream re-derives automatically.
 *   - Call `installUnifiedIntelligence()` once at app root.
 */

export * from "./types";
export { mergeTimeline, groupByDay } from "./timeline";
export { computeLearningHealth } from "./health-score";
export { nextBestAction, nextBestActions } from "./next-best";
export { buildDailyCoach } from "./daily-coach";
export { buildSmartNotifications } from "./notifications";
export { buildStudyJourney } from "./journey";
export { buildWeeklyReflection } from "./reflection";
export { installUnifiedIntelligence, onIntelligenceInvalidated } from "./cross-sync";

export {
  useLearningHealth,
  useDailyCoach,
  useNextBestAction,
  useNextBestActions,
  useSmartNotifications,
  useStudyJourney,
  useUnifiedTimeline,
  useWeeklyReflection,
} from "./hooks";

// Convenience re-exports for surfaces that only want the shared vocab.
export { emitCrossFeature, onCrossFeature } from "@/lib/rc6";
