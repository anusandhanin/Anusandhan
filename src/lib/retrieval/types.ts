import { z } from "zod";
import type { KGEntity, Citation, EntityMetadata } from "@/lib/kg/types";

export type RetrievalStrategyId =
  | "vector" | "keyword" | "graph" | "metadata"
  | "formula" | "pyq" | "notes" | "flashcard" | "concept" | "resource";

export const RetrievalQuerySchema = z.object({
  text: z.string().min(1),
  exam: z.string().optional(),
  subject: z.string().optional(),
  chapter: z.string().optional(),
  topic: z.string().optional(),
  language: z.string().optional(),
  difficulty: z.enum(["easy", "medium", "hard", "expert"]).optional(),
  types: z.array(z.string()).optional(),
  limit: z.number().int().min(1).max(200).default(20),
  strategies: z.array(z.custom<RetrievalStrategyId>()).optional(),
  contextWindow: z.number().int().min(1024).max(1_000_000).default(16_000),
  citationStrictness: z.enum(["none", "loose", "strict"]).default("loose"),
  student: z
    .object({ id: z.string(), mastery: z.record(z.string(), z.number()).optional() })
    .optional(),
});
export type RetrievalQuery = z.infer<typeof RetrievalQuerySchema>;

export interface RetrievalIntent {
  kind: "explain" | "formula" | "pyq" | "definition" | "compare" | "howto" | "example" | "search";
  subject?: string;
  topic?: string;
  concept?: string;
  keywords: string[];
  entityHints: string[];
  needs: RetrievalStrategyId[];
  reasoningDepth: "shallow" | "medium" | "deep";
}

export interface RetrievalPlan {
  intent: RetrievalIntent;
  rewrites: string[];
  strategies: { id: RetrievalStrategyId; weight: number; limit: number }[];
}

export interface Provenance {
  entityId: string;
  chunkId?: string;
  embeddingId?: string;
  embeddingVersion?: number;
  graphNodeId?: string;
  indexVersion: string;
  pipelineVersion: string;
  strategy: RetrievalStrategyId;
  retrievedAt: string;
}

export interface RetrievalResult {
  entity: KGEntity;
  strategy: RetrievalStrategyId;
  score: number;
  rawScore: number;
  reasons: string[];
  citations: Citation[];
  provenance: Provenance;
  metadata: EntityMetadata;
}

export interface ConfidenceScore {
  overall: number;
  band: "high" | "medium" | "low";
  agreement: number;
  coverage: number;
  citationQuality: number;
  rerank: number;
}

export interface RetrievalContext {
  query: RetrievalQuery;
  plan: RetrievalPlan;
  results: RetrievalResult[];
  contextText: string;
  citations: Citation[];
  confidence: ConfidenceScore;
  tokenBudget: number;
  tokensUsed: number;
  telemetry: RetrievalTelemetry;
}

export interface RetrievalTelemetry {
  queryMs: number;
  planMs: number;
  perStrategyMs: Record<string, number>;
  mergeMs: number;
  rerankMs: number;
  cacheHits: number;
  cacheMisses: number;
  totalCandidates: number;
  returned: number;
}

export interface HybridSearchResponse {
  results: RetrievalResult[];
  confidence: ConfidenceScore;
  citations: Citation[];
  telemetry: RetrievalTelemetry;
}
