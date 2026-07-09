/**
 * Evaluation Provider architecture — public entrypoint.
 *
 * Business logic depends only on this module. Concrete evaluators
 * (rule-based, LLM, hybrid, noop, future) self-register with the registry
 * and are swappable without touching application code.
 *
 * This layer is fully additive: existing generators keep working; new
 * generators can optionally route output through
 * `evaluationRegistry.defaultProvider().evaluate(...)` before publishing.
 */
export * from "./types";
export * from "./errors";
export { DEFAULT_THRESHOLDS, DEFAULT_CAPABILITIES, PIPELINE_STAGES } from "./constants";
export type { PipelineStage } from "./constants";
export type { EvaluationProvider } from "./provider";
export { EvaluationPipeline, aggregateScore, computeConfidence, decide } from "./pipeline";
export { evaluationRegistry } from "./registry";

import { evaluationRegistry } from "./registry";
import { NoopEvaluationProvider } from "./providers/noop";
import { RuleBasedEvaluationProvider } from "./providers/rule-based";
import { LLMEvaluationProvider } from "./providers/llm";
import { HybridEvaluationProvider } from "./providers/hybrid";

export {
  NoopEvaluationProvider,
  RuleBasedEvaluationProvider,
  LLMEvaluationProvider,
  HybridEvaluationProvider,
};

// Register defaults. Rule-based is the default because it is deterministic
// and safe for production use; LLM and Hybrid may be enabled per-call.
const ruleProvider = new RuleBasedEvaluationProvider();
const llmProvider = new LLMEvaluationProvider();
const hybridProvider = new HybridEvaluationProvider(ruleProvider, llmProvider);
const noopProvider = new NoopEvaluationProvider();

evaluationRegistry.registerProvider(ruleProvider, { asDefault: true });
evaluationRegistry.registerProvider(llmProvider);
evaluationRegistry.registerProvider(hybridProvider);
evaluationRegistry.registerProvider(noopProvider);

export function getEvaluationProvider(name?: string) {
  return evaluationRegistry.getProvider(name);
}
