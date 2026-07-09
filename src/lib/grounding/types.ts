import { z } from "zod";
import type { AIContext } from "@/lib/context-builder/context.types";
import type { HybridSearchResponse, RetrievalResult } from "@/lib/retrieval/types";
import type { Citation } from "@/lib/kg/types";

export type IntentKind =
  | "question" | "explanation" | "summarization" | "revision"
  | "quiz" | "mock" | "flashcard" | "mindmap" | "notes"
  | "comparison" | "formula" | "definition" | "pyq"
  | "current_affairs" | "strategy" | "motivation" | "planning"
  | "career" | "code" | "image" | "table" | "math" | "ocr" | "multi_step";

export interface IntentAnalysis {
  kind: IntentKind;
  confidence: number;
  needsRetrieval: boolean;
  needsWeb: boolean;
  needsOCR: boolean;
  needsMultimodal: boolean;
  keywords: string[];
}

export type KnowledgeSourceKind =
  | "knowledge_graph" | "exam_pack" | "syllabus" | "concept_graph"
  | "formula_library" | "notes" | "flashcards" | "mindmap"
  | "pyq" | "current_affairs" | "student_notes" | "bookmarks"
  | "uploaded_pdf" | "ocr" | "teacher_resources" | "glossary"
  | "definitions" | "examples" | "study_plan" | "analytics"
  | "evaluation" | "ai_memory" | "web";

export interface RetrievalPlan {
  intent: IntentAnalysis;
  sources: KnowledgeSourceKind[];
  filters: {
    exam?: string;
    subject?: string;
    chapter?: string;
    topic?: string;
    difficulty?: "easy" | "medium" | "hard" | "expert";
    language?: string;
    freshDays?: number;
  };
  topK: number;
  tokenBudget: number;
}

export interface EvidenceItem {
  id: string;
  source: KnowledgeSourceKind;
  entityId?: string;
  text: string;
  score: number;
  official: boolean;
  citations: Citation[];
  metadata: Record<string, unknown>;
}

export interface Evidence {
  items: EvidenceItem[];
  citations: Citation[];
  conflicts: { itemIds: string[]; reason: string }[];
  merged: number;
  dropped: number;
}

export interface AssembledPrompt {
  system: string;
  user: string;
  evidenceBlock: string;
  contextBlock: string;
  tokensUsed: number;
}

export interface GroundedAnswer {
  text: string;
  citations: Citation[];
  reasoning?: string;
  raw?: unknown;
  provider: string;
  model: string;
  latencyMs: number;
}

export interface ValidationOutcome {
  passed: boolean;
  issues: {
    kind: "unsupported_claim" | "missing_citation" | "conflict"
      | "policy_violation" | "hallucination" | "unsafe" | "fabricated_citation";
    message: string;
    severity: "info" | "warn" | "error";
  }[];
  repaired?: boolean;
}

export interface ConfidenceReport {
  overall: number;
  band: "very_low" | "low" | "medium" | "high" | "very_high";
  retrieval: number;
  evidence: number;
  agreement: number;
  citationCoverage: number;
  validation: number;
  model: number;
  hallucinationRisk: "very_low" | "low" | "medium" | "high";
}

export interface GroundingRequest {
  userId: string;
  examId: string;
  query: string;
  topicId?: string;
  language?: string;
  attachments?: {
    kind: "pdf" | "docx" | "pptx" | "image" | "scanned" | "table";
    uri: string;
    text?: string;
  }[];
  allowWeb?: boolean;
  provider?: string;
  model?: string;
  tokenBudget?: number;
  debug?: boolean;
}

export const GroundingRequestSchema = z.object({
  userId: z.string(),
  examId: z.string(),
  query: z.string().min(1),
  topicId: z.string().optional(),
  language: z.string().optional(),
  attachments: z.array(z.object({
    kind: z.enum(["pdf", "docx", "pptx", "image", "scanned", "table"]),
    uri: z.string(),
    text: z.string().optional(),
  })).optional(),
  allowWeb: z.boolean().optional(),
  provider: z.string().optional(),
  model: z.string().optional(),
  tokenBudget: z.number().int().min(1024).max(1_000_000).optional(),
  debug: z.boolean().optional(),
});

export interface GroundingTrace {
  intent: IntentAnalysis;
  plan: RetrievalPlan;
  contextSummary: {
    tokens: number;
    confidence: number;
    sources: string[];
  };
  evidenceCount: number;
  promptTokens: number;
  retrieval: HybridSearchResponse["telemetry"];
  provider: string;
  model: string;
  cacheStatus: "hit" | "miss" | "bypass";
  latencyMs: {
    total: number;
    intent: number;
    context: number;
    retrieval: number;
    evidence: number;
    prompt: number;
    generation: number;
    validation: number;
  };
  costEstimate?: number;
}

export interface GroundedResponse {
  answer: GroundedAnswer;
  citations: Citation[];
  confidence: ConfidenceReport;
  validation: ValidationOutcome;
  evidence: Evidence;
  context: AIContext;
  trace?: GroundingTrace;
}

export interface LlmProvider {
  id: string;
  model: string;
  generate(prompt: AssembledPrompt, opts?: { temperature?: number }): Promise<GroundedAnswer>;
}

export interface GroundingRetrievers {
  retrieveContext(query: {
    text: string; exam?: string; topic?: string; limit?: number; contextWindow?: number;
  }): Promise<HybridSearchResponse>;
}

export type { AIContext, RetrievalResult };
