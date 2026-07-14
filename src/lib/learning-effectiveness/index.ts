/**
 * Learning Effectiveness Framework (LEF) — public surface.
 *
 * The evidence-driven evaluation layer of the Learning Operating
 * System. Observes outcomes emitted by existing engines (LCR, LPE,
 * LIE, ALJE, Orchestrator, Analytics), compares them against declared
 * expectations, scores recommendations / strategies / journeys /
 * capabilities, feeds back into personalization, and exposes a
 * developer-facing quality dashboard. Fully additive.
 */

export * from "./types";
export {
  observe,
  type ObserveInput,
} from "./observe";
export {
  recordRecommendation,
  transitionRecommendation,
  evaluateRecommendation,
  listRecommendationEvaluations,
  type RecommendationEvaluation,
  type RecordRecommendationInput,
} from "./recommendations";
export {
  defineStrategy,
  recordStrategyRun,
  recordStrategyCompletion,
  strategyEffectiveness,
  allStrategyEffectiveness,
  bestStrategyFor,
} from "./strategies";
export {
  journeyEffectiveness,
  allJourneyEffectiveness,
  userJourneySummary,
} from "./journey-effectiveness";
export {
  capabilityEffectiveness,
  allCapabilityEffectiveness,
} from "./capability-effectiveness";
export {
  defineExperiment,
  pickExperimentArm,
  experimentResult,
  allExperimentResults,
} from "./experiments";
export {
  computePersonalizationBiases,
  type PersonalizationBiases,
} from "./personalization-feedback";
export {
  explainRecommendation,
  explainStrategy,
  explainJourney,
  explainCapability,
  type EffectivenessExplanation,
} from "./explanations";
export {
  qualityDashboard,
  type QualityDashboardSnapshot,
} from "./dashboard";
export {
  scoreFromObservations,
  evaluateExpectation,
} from "./scoring";
export {
  markJourneyRun,
  markJourneyCompletion,
  listObservations,
  listRecommendations,
  _resetLEFForTests,
} from "./store";
