/**
 * Evaluation Provider — canonical types.
 */

export type ArtifactType =
  | "notes"
  | "flashcards"
  | "mind_map"
  | "mock_question"
  | "pyq"
  | "revision_sheet"
  | "study_plan"
  | "summary"
  | "explanation"
  | "ocr_output"
  | "extracted_syllabus"
  | "generated_metadata"
  | "knowledge_graph_mutation"
  | "recommendation"
  | "mission_plan"
  | "notification";

export type QualityDimension =
  | "accuracy"
  | "curriculum_alignment"
  | "completeness"
  | "readability"
  | "concept_coverage"
  | "pedagogical_quality"
  | "difficulty_appropriateness"
  | "hallucination_risk"
  | "citation_quality"
  | "formatting"
  | "grammar"
  | "consistency"
  | "novelty"
  | "duplicate_risk"
  | "safety"
  | "bias"
  | "toxicity"
  | "knowledge_graph_consistency"
  | "schema_compliance";

export type EvaluationDecision =
  | "approved"
  | "approved_with_warnings"
  | "retry"
  | "reject"
  | "manual_review"
  | "escalate";

export type EvaluationSeverity = "info" | "warning" | "error" | "critical";

export type EvaluationIssue = {
  code: string;
  dimension?: QualityDimension;
  severity: EvaluationSeverity;
  message: string;
  path?: string;
};

export type EvaluationContext = {
  exam?: string;
  subject?: string;
  chapter?: string;
  topic?: string;
  studentProfile?: Record<string, unknown>;
  knowledgeGraphContext?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  generationModel?: string;
  provider?: string;
  promptVersion?: string;
  schemaVersion?: string;
};

export type EvaluationRequest = {
  artifact: unknown;
  artifactType: ArtifactType;
  context?: EvaluationContext;
  thresholds?: Partial<Thresholds>;
  correlationId?: string;
};

export type Thresholds = {
  minOverallScore: number; // 0..1
  minAccuracy: number;
  maxHallucinationRisk: number;
  minCitationScore: number;
  maxDuplicateRisk: number;
};

export type DimensionScore = {
  dimension: QualityDimension;
  score: number; // 0..1
  weight?: number;
  explanation?: string;
};

export type EvaluationTraceStage = {
  stage: string;
  provider?: string;
  duration_ms: number;
  ok: boolean;
  details?: Record<string, unknown>;
};

export type EvaluationResponse = {
  overallScore: number;
  decision: EvaluationDecision;
  confidence: number;
  dimensionScores: DimensionScore[];
  issues: EvaluationIssue[];
  warnings: EvaluationIssue[];
  recommendations: string[];
  provider: string;
  latency_ms: number;
  cost_usd: number;
  trace: EvaluationTraceStage[];
  correlationId?: string;
};

export type ProviderCapabilities = {
  supportsBatchEvaluation: boolean;
  supportsStreaming: boolean;
  supportsLLMReasoning: boolean;
  supportsRuleChecks: boolean;
  supportsKnowledgeGraphValidation: boolean;
  supportsCostEstimation: boolean;
  supportsDetailedFeedback: boolean;
  supportsComparison: boolean;
};

export type ProviderHealth = {
  status: "healthy" | "degraded" | "down";
  provider_version: string;
  message?: string;
};

export type ProviderStatistics = {
  latency_ms: number;
  cost_usd: number;
  throughput_per_min: number;
  success_rate: number;
  failure_rate: number;
  average_score: number;
  approval_rate: number;
  retry_rate: number;
  false_positive_estimate: number;
  false_negative_estimate: number;
  provider_version: string;
};

export type ComparisonResult = {
  winner: "a" | "b" | "tie";
  a: EvaluationResponse;
  b: EvaluationResponse;
  rationale?: string;
};
