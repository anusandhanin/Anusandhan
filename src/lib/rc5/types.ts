/**
 * RC5 — Shared types for Raman trust & intelligence layer.
 *
 * These types are deliberately small and serializable so every
 * surface (Home, Classroom, Exam Hub, Raman) can consume the same
 * recommendation, evidence, and confidence shapes.
 */

export type Confidence = "high" | "moderate" | "needs-verification";

export type EvidenceKind =
  | "uploaded-material"
  | "knowledge-base"
  | "general-knowledge"
  | "personalized-inference";

export type Evidence = {
  kind: EvidenceKind;
  label: string;                // e.g. "Chapter: Electrochemistry"
  ref?: string;                 // route / document id / concept id
  snippet?: string;
};

export type RecommendationKind =
  | "revise" | "practice" | "read" | "mock" | "flashcards"
  | "plan" | "rest" | "explore";

export type Recommendation = {
  id: string;
  kind: RecommendationKind;
  title: string;
  cta?: { label: string; to: string };
  priority: number;             // 0..1 higher = more urgent
  confidence: Confidence;
  reasons: string[];            // 1–4 short bullets, plain language
  evidence?: Evidence[];
  tags?: string[];
  expiresAt?: string;
  dedupeKey?: string;           // used to suppress recent duplicates
};

export type RecommendationInputs = {
  exam?: string;
  learningHealth?: LearningHealthBreakdown;
  weakConcepts?: Array<{ id: string; title: string; mastery: number; lastReviewedDaysAgo?: number }>;
  overdueRevisions?: Array<{ id: string; title: string; dueDaysAgo: number }>;
  mockPerformance?: Array<{ id: string; title: string; accuracyDelta: number; takenDaysAgo: number }>;
  pyqTrends?: Array<{ concept: string; frequency: number }>;
  plannerCommitments?: Array<{ id: string; title: string; when: string }>;
  availableMinutes?: number;
  recentCompletions?: Array<{ dedupeKey: string; completedAt: string }>;
};

export type LearningHealthComponent = {
  key: "consistency" | "revision" | "practice" | "retention" | "mock";
  label: string;
  score: number;                // 0..100
  status: "excellent" | "strong" | "moderate" | "needs-attention";
  reason: string;
  improve: string;              // one actionable sentence
};

export type LearningHealthBreakdown = {
  overall: number;              // 0..100
  components: LearningHealthComponent[];
};
