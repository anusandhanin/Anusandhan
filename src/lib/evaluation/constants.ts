import type { ProviderCapabilities, Thresholds } from "./types";

export const DEFAULT_THRESHOLDS: Thresholds = {
  minOverallScore: 0.7,
  minAccuracy: 0.75,
  maxHallucinationRisk: 0.25,
  minCitationScore: 0.5,
  maxDuplicateRisk: 0.3,
};

export const DEFAULT_CAPABILITIES: ProviderCapabilities = {
  supportsBatchEvaluation: true,
  supportsStreaming: false,
  supportsLLMReasoning: false,
  supportsRuleChecks: true,
  supportsKnowledgeGraphValidation: false,
  supportsCostEstimation: true,
  supportsDetailedFeedback: true,
  supportsComparison: true,
};

export const PIPELINE_STAGES = [
  "schema_validation",
  "rule_checks",
  "knowledge_graph_validation",
  "duplicate_detection",
  "llm_evaluation",
  "score_aggregation",
  "approval_decision",
  "telemetry",
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];
