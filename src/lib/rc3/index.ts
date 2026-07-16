/**
 * RC3 — The Learning Companion (Trust Layer)
 * ------------------------------------------------------------
 * Additive orchestration built on RC1 primitives (LIE, LEF,
 * Persona, Journeys, Revision, Grounding) and RC2 intelligence.
 *
 * RC3 does not add product surfaces. It formalizes trust:
 *   • Content lifecycle + confidence
 *   • Grounded answer envelope with uncertainty
 *   • Explainable recommendations (Why?)
 *   • Human feedback loop
 *   • AI quality telemetry
 *   • Release governance checklist
 *
 * Nothing here changes existing routes, schemas, or APIs.
 */

export * from "./types";
export * from "./content-lifecycle";
export * from "./grounded-answer";
export * from "./why-explainer";
export * from "./feedback-loop";
export * from "./ai-quality";
export * from "./coach";
export * from "./release-governance";
