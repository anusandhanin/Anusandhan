/**
 * RC2 shared types — every intelligence output carries a rationale
 * and a confidence signal so nothing is presented as a black box.
 */

export interface Explainable {
  rationale: string[];
  confidence: number; // 0..1
  updatedAt: string;
}

export interface LearningHealth extends Explainable {
  retention: number;         // 0..1 rolling
  focus: number;             // 0..1 recent deep-focus quality
  consistency: number;       // 0..1 sessions/week
  masteryVelocity: number;   // concepts mastered / week (raw)
  readiness: number;         // 0..1 exam readiness
}

export type RecommendationKind =
  | "practice" | "revise" | "read" | "flashcards"
  | "mock" | "raman" | "break" | "reflect";

export interface RC2Recommendation extends Explainable {
  id: string;
  kind: RecommendationKind;
  title: string;
  targetId?: string;      // concept / chapter / asset
  estimateMin: number;
  priority: number;       // 0..1
  evidence: Array<{ signal: string; value: number | string }>;
}

export interface AdaptivePlanStep {
  order: number;
  kind: RecommendationKind;
  title: string;
  minutes: number;
  rationale: string;
}
export interface AdaptivePlan extends Explainable {
  learnerId: string;
  totalMinutes: number;
  steps: AdaptivePlanStep[];
}

export type MistakeClass =
  | "concept-misunderstanding"
  | "careless"
  | "calculation"
  | "memory-lapse"
  | "time-pressure"
  | "misinterpretation"
  | "repeated-misconception";

export interface ClassifiedMistake {
  id: string;
  conceptId?: string;
  class: MistakeClass;
  rationale: string;
  confidence: number;
  occurredAt: string;
}

export interface Prediction<T> extends Explainable {
  value: T;
  lower?: T;
  upper?: T;
}
