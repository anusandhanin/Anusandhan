/**
 * Adaptive Learning Journey Engine (ALJE) — public surface.
 *
 * The experience layer of the Learning Operating System. Composes,
 * sequences, adapts, monitors, recovers, completes and explains
 * multi-capability learning journeys. Consumes LCR + LIE + LPE; never
 * replaces them. Backward compatible — capabilities still launch
 * independently through the Learning Orchestrator.
 */

export * from "./types";
export { journeyLibrary } from "./library";
export {
  JOURNEY_EVENTS,
  publishJourneyEvent,
  type JourneyEventName,
} from "./events";
export {
  saveJourney,
  getActiveJourney,
  listJourneyHistory,
  getJourneyStats,
  _resetJourneyMemoryForTests,
  type JourneyMemoryStats,
} from "./memory";
export {
  generateJourney,
  type GenerateJourneyRequest,
} from "./generator";
export {
  adaptJourney,
  type AdaptationSignals,
  type AdaptationResult,
} from "./adaptation";
export { explainJourney, type JourneyExplanation } from "./explanations";
export {
  markGenerated,
  startJourney,
  pauseJourney,
  resumeJourney,
  completeStep,
  skipStep,
  completeJourney,
  abandonJourney,
  applyAdaptation,
  currentJourney,
} from "./engine";
export { matchJourneyIntent, type JourneyIntentMatch } from "./search";
export { getJourneyAnalytics, type JourneyAnalyticsSnapshot } from "./analytics";
