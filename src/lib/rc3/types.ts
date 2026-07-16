/**
 * RC3 shared types — every trust output carries provenance and
 * calibrated uncertainty.
 */

export type ContentStatus =
  | "draft" | "review" | "approved" | "published" | "deprecated" | "archived";

export interface ContentMeta {
  id: string;
  kind:
    | "syllabus" | "concept" | "note" | "flashcard" | "question"
    | "pyq" | "formula" | "mindmap" | "summary" | "case-study"
    | "example" | "current-affairs";
  version: number;
  status: ContentStatus;
  difficulty?: 1 | 2 | 3 | 4 | 5;
  source?: string;
  examRelevance?: number;      // 0..1
  linkedConcepts?: string[];
  learningObjectives?: string[];
  estimatedMinutes?: number;
  prerequisites?: string[];
  lastUpdatedAt: string;
  confidence: number;          // 0..1
  warnings?: string[];         // e.g. "outdated after 2024 reform"
}

export interface Evidence {
  kind: "syllabus" | "document" | "history" | "concept-graph" | "conversation";
  ref: string;
  snippet?: string;
  weight: number;              // 0..1
}

export interface GroundedAnswer {
  answer: string;
  explanation: string;
  evidence: Evidence[];
  relatedConcepts: string[];
  nextStep?: { title: string; kind: string };
  uncertainty: number;         // 0..1 (higher = less certain)
  hedged: boolean;
  updatedAt: string;
}

export type FeedbackVerdict =
  | "helpful" | "not-helpful" | "incorrect"
  | "confusing" | "too-difficult" | "too-easy" | "needs-explanation";

export interface FeedbackRecord {
  id: string;
  userId: string;
  targetKind: "recommendation" | "answer" | "content";
  targetId: string;
  verdict: FeedbackVerdict;
  comment?: string;
  createdAt: string;
}

export interface AIQualitySample {
  id: string;
  requestId: string;
  latencyMs: number;
  grounded: boolean;
  hedged: boolean;
  hallucinationScore?: number; // 0..1 (lower is better)
  formattingOk: boolean;
  reasoningStable: boolean;
  repetitionScore?: number;
  createdAt: string;
}

export interface AIQualitySnapshot {
  samples: number;
  medianLatencyMs: number;
  groundingRate: number;
  hedgeRate: number;
  meanHallucinationScore: number;
  formattingOkRate: number;
}
