/**
 * RC2 Unified Learning Intelligence Facade
 * ---------------------------------------------------------------
 * Additive orchestration layer for Anusandhan RC2. Does NOT
 * duplicate any existing engine — it composes them into a single,
 * evidence-forward surface answering the RC2 question:
 *
 *   "Does this measurably help the learner?"
 *
 * Wraps: Learning Intelligence Engine, Learning Effectiveness
 * Framework, Learning Persona, Learning Journeys, Revision Engine,
 * Mistakes-to-Assets, Recommendations, Platform Analytics.
 *
 * Every output carries an explainable rationale + confidence.
 */

export * from "./types";
export * from "./learning-intelligence-facade";
export * from "./effectiveness-metrics";
export * from "./adaptive-plan";
export * from "./mistake-intelligence";
export * from "./recommendation-engine";
export * from "./prediction";
export * from "./release-audit";
