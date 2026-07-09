// Hybrid Question Retrieval & Intelligent Selection Engine — Core Types
// Pure, side-effect-free type definitions shared across the retrieval pipeline.
// No runtime dependencies. Safe to import from server or client.

import type { BlueprintSchema } from "@/lib/mock-blueprints/validation";

export type DifficultyLevel = "easy" | "medium" | "hard" | "expert";
export type QuestionType =
  | "mcq"
  | "msq"
  | "numerical"
  | "true_false"
  | "match"
  | "fill_blank"
  | "descriptive"
  | "case_study";
export type BloomLevel =
  | "remember"
  | "understand"
  | "apply"
  | "analyze"
  | "evaluate"
  | "create";

export type RetrievalSource =
  | "official_bank"
  | "pyq"
  | "memory_based"
  | "ai_generated"
  | "editorial"
  | "adaptive"
  | "revision"
  | "weak_topic"
  | "current_affairs"
  | "formula"
  | "case_study"
  | "institution";

export type RetrievalMode =
  | "mock"
  | "practice"
  | "revision"
  | "adaptive"
  | "simulation"
  | "daily_quiz"
  | "tutor";

/** Canonical, normalized question shape the pipeline operates on. */
export interface QuestionCandidate {
  id: string;
  source: RetrievalSource;
  exam_id?: string | null;
  subject?: string | null;
  chapter?: string | null;
  topic?: string | null;
  subtopic?: string | null;
  concept_ids?: string[];
  question_type: QuestionType;
  difficulty: DifficultyLevel;
  bloom?: BloomLevel | null;
  language?: string | null;
  marks: number;
  negative_marks?: number | null;
  estimated_time_seconds?: number | null;
  is_pyq?: boolean;
  pyq_year?: number | null;
  quality_score?: number | null; // 0-100
  approval_status?: "draft" | "review" | "approved" | "retired";
  edition?: string | null;
  content_hash?: string | null; // for dedup
  answer_hash?: string | null; // for dedup
  last_used_at?: string | null;
  usage_count?: number | null;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

/** Per-user learning signals used for adaptive personalization. */
export interface LearnerProfile {
  user_id: string;
  weak_topics?: string[];
  strong_topics?: string[];
  weak_concepts?: string[];
  recent_mistake_ids?: string[];
  skipped_ids?: string[];
  low_confidence_topics?: string[];
  slow_topics?: string[];
  revision_queue_ids?: string[];
  recently_attempted_ids?: string[]; // dedup / freshness
  readiness_score?: number; // 0-100
  target_score?: number;
  target_percentile?: number;
  learning_velocity?: number;
  retention_score?: number;
}

export interface RetrievalConstraints {
  question_types?: QuestionType[];
  languages?: string[];
  min_marks?: number;
  max_marks?: number;
  min_estimated_time?: number;
  max_estimated_time?: number;
  exclude_ids?: string[];
  include_ids?: string[];
  approval_status?: Array<"draft" | "review" | "approved">;
  pyq_ratio?: number; // 0-1 target share of PYQ
  allow_ai_generated?: boolean;
  seed?: number;
}

export interface RetrievalRequest {
  blueprint: BlueprintSchema;
  blueprint_version?: number;
  mode: RetrievalMode;
  learner?: LearnerProfile;
  constraints?: RetrievalConstraints;
  pool_size?: number; // desired candidate pool before selection
  target_count?: number; // fallback if blueprint.total_questions is absent
}

/** Per-dimension scores computed by the scoring engine. */
export interface CandidateScores {
  blueprint_match: number;
  difficulty_match: number;
  topic_match: number;
  knowledge_coverage: number;
  learning_value: number;
  quality: number;
  pyq_importance: number;
  novelty: number;
  revision_benefit: number;
  time_fit: number;
  confidence: number;
  adaptive_relevance: number;
  question_health: number;
  weighted: number; // final composite score
}

export interface ScoringWeights {
  blueprint_match: number;
  difficulty_match: number;
  topic_match: number;
  knowledge_coverage: number;
  learning_value: number;
  quality: number;
  pyq_importance: number;
  novelty: number;
  revision_benefit: number;
  time_fit: number;
  confidence: number;
  adaptive_relevance: number;
  question_health: number;
  weak_topic_bonus: number;
  recent_mistake_bonus: number;
  duplicate_penalty: number;
  repeat_concept_penalty: number;
  recently_attempted_penalty: number;
}

export interface ScoredCandidate {
  candidate: QuestionCandidate;
  scores: CandidateScores;
  reasons: string[]; // human-readable selection reasoning
}

export interface SelectionReasoning {
  question_id: string;
  why_selected: string;
  blueprint_rule?: string;
  addresses_weakness?: string;
  knowledge_graph_links?: string[];
  difficulty_justification: string;
  expected_learning_outcome?: string;
  revision_impact?: string;
  selection_confidence: number; // 0-100
}

export interface DistributionSnapshot {
  by_difficulty: Record<DifficultyLevel, number>;
  by_question_type: Record<string, number>;
  by_bloom: Partial<Record<BloomLevel, number>>;
  by_subject: Record<string, number>;
  by_topic: Record<string, number>;
  by_source: Record<string, number>;
  pyq_ratio: number;
}

export interface QuestionManifest {
  manifest_id: string;
  blueprint_version: number;
  retrieval_version: string;
  mode: RetrievalMode;
  seed: number;
  created_at: string;
  question_ids: string[];
  selection: SelectionReasoning[];
  distribution: DistributionSnapshot;
  quality: {
    avg_quality: number;
    avg_confidence: number;
    coverage_score: number;
    balance_score: number;
    compliance_score: number;
  };
  source_attribution: Record<string, number>;
  candidate_pool_size: number;
  duplicates_removed: number;
  telemetry: RetrievalTelemetry;
}

export interface RetrievalTelemetry {
  retrieval_ms: number;
  scoring_ms: number;
  dedup_ms: number;
  balancing_ms: number;
  selection_ms: number;
  total_ms: number;
  candidate_count: number;
  post_dedup_count: number;
  final_count: number;
  fallback_used: boolean;
  degraded_reasons: string[];
}

export const RETRIEVAL_VERSION = "retrieval@1.0.0-core";
