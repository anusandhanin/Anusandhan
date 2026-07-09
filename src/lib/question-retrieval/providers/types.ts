// Federated Question Retrieval — Provider Interfaces & Federation Types
// Pure types. No runtime deps beyond core retrieval types.

import type {
  QuestionCandidate,
  QuestionType,
  RetrievalRequest,
} from "../types";

export type ProviderId =
  | "question_bank"
  | "pyq"
  | "ai_generated"
  | "knowledge_graph"
  | "embedding"
  | (string & {});

export type ProviderKind =
  | "curated"
  | "pyq"
  | "ai"
  | "graph"
  | "semantic"
  | "other";

export type ProviderHealthStatus = "healthy" | "degraded" | "down" | "unknown";

export interface ProviderCapabilities {
  supported_exams?: string[] | "*";
  supported_question_types?: QuestionType[] | "*";
  supports_pyq?: boolean;
  supports_ai_generated?: boolean;
  supports_semantic?: boolean;
  supports_kg_traversal?: boolean;
}

export interface ProviderHealthSnapshot {
  status: ProviderHealthStatus;
  latency_ms: number | null;
  error_rate: number; // 0-1 rolling
  availability: number; // 0-1 rolling
  last_candidate_count: number;
  last_cache_hit: boolean | null;
  last_checked_at: string;
}

/** Provenance carried alongside every normalized candidate. */
export interface CandidateProvenance {
  provider_id: ProviderId;
  provider_kind: ProviderKind;
  source_id: string; // provider-native id
  retrieval_reason: string; // human-readable
  provider_confidence: number; // 0-1
  provider_weight: number; // effective weight applied
  similarity_score?: number | null; // for semantic providers
  retrieved_at: string; // ISO
  normalization_version: string;
  ranking_contribution?: number | null; // filled by orchestrator
}

/** A candidate as returned by federation, with provenance attached. */
export interface FederatedCandidate {
  candidate: QuestionCandidate;
  provenance: CandidateProvenance;
}

/** Common request shape every provider receives. */
export interface ProviderRetrieveRequest {
  request: RetrievalRequest;
  limit?: number;
  signal?: AbortSignal;
}

/** The universal provider contract. */
export interface IQuestionProvider {
  readonly id: ProviderId;
  readonly name: string;
  readonly kind: ProviderKind;
  readonly priority: number; // higher runs first / tie-breaks in merge
  readonly capabilities: ProviderCapabilities;

  supports(request: RetrievalRequest): boolean;
  retrieve(input: ProviderRetrieveRequest): Promise<FederatedCandidate[]>;
  health(): ProviderHealthSnapshot;
}

/** Configurable per-provider weight, exam-aware. */
export interface ProviderWeightConfig {
  default: number;
  by_exam?: Record<string, number>;
}

export interface FederationConfig {
  weights: Partial<Record<ProviderId, ProviderWeightConfig>>;
  per_provider_timeout_ms?: number;
  per_provider_retries?: number;
  overall_timeout_ms?: number;
  cache_ttl_ms?: number;
  min_providers_required?: number;
}

export interface ProviderExecutionReport {
  provider_id: ProviderId;
  name: string;
  status: "ok" | "empty" | "timeout" | "error";
  latency_ms: number;
  retries: number;
  candidate_count: number;
  cache_hit: boolean;
  error?: string;
}

export interface FederationResult {
  candidates: FederatedCandidate[];
  reports: ProviderExecutionReport[];
  federation_ms: number;
  normalization_ms: number;
  degraded: boolean;
}

export const NORMALIZATION_VERSION = "norm@1.0.0";
