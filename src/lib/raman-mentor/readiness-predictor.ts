/**
 * Raman Mentor — Readiness Prediction + Explainability.
 * Pure predictor. Combines mastery breadth/depth, practice accuracy,
 * mock performance, consistency, revision coverage, and time-to-exam
 * into a readiness score, projected marks, percentile band, and
 * cutoff probability — each with transparent factor contributions.
 */
import type { LearningSignals, LearningProfile } from "@/lib/learning-intelligence";
import { publishMentorEvent } from "./mentor-events";

export type ReadinessBand = "foundation" | "developing" | "on-track" | "exam-ready" | "peak";

export interface ReadinessFactor {
  key: string;
  label: string;
  value: number;        // normalized 0..1 input
  weight: number;       // 0..1
  contribution: number; // value * weight
  note: string;
}

export interface ReadinessProjection {
  score: number;             // 0..1  overall readiness
  band: ReadinessBand;
  projected_marks: number;   // 0..max_marks
  projected_percentile: number; // 0..100
  cutoff_probability: number;   // 0..1
  confidence: number;           // 0..1
  factors: ReadinessFactor[];
  strengths: string[];
  gaps: string[];
  recommendations: string[];
  assumptions: string[];
}

export interface ReadinessInput {
  user_id: string;
  signals: LearningSignals;
  profile: LearningProfile;
  /** total syllabus concept count for breadth calc. */
  syllabus_size?: number;
  /** exam max marks. Default 300 (typical MCQ competitive exam). */
  max_marks?: number;
  /** cutoff as fraction of max_marks (0..1). Default 0.5. */
  cutoff_fraction?: number;
  /** historical mock scores (0..1) for stability signal. */
  mock_history?: number[];
}

const W = {
  mastery_breadth: 0.18,
  mastery_depth: 0.18,
  practice_accuracy: 0.16,
  mock_score: 0.18,
  consistency: 0.12,
  revision_coverage: 0.10,
  time_readiness: 0.08,
};

function clamp01(n: number): number { return Math.max(0, Math.min(1, n)); }

function bandOf(score: number): ReadinessBand {
  if (score >= 0.90) return "peak";
  if (score >= 0.75) return "exam-ready";
  if (score >= 0.55) return "on-track";
  if (score >= 0.35) return "developing";
  return "foundation";
}

/** Logistic mapping from readiness -> percentile (steeper near cutoff). */
function toPercentile(score: number): number {
  const x = (score - 0.5) * 8;
  const p = 1 / (1 + Math.exp(-x));
  return +(p * 100).toFixed(1);
}

/** Std-dev of recent mocks -> stability (lower variance = higher confidence). */
function mockStability(history: number[]): number {
  if (history.length < 2) return 0.5;
  const m = history.reduce((s, x) => s + x, 0) / history.length;
  const v = history.reduce((s, x) => s + (x - m) ** 2, 0) / history.length;
  return clamp01(1 - Math.sqrt(v) * 2);
}

export function predictReadiness(input: ReadinessInput): ReadinessProjection {
  const { signals: s, profile: p } = input;
  const syllabusSize = Math.max(1, input.syllabus_size ?? Math.max(
    50,
    Object.keys(s.mastery.concept_mastery).length,
  ));
  const maxMarks = input.max_marks ?? 300;
  const cutoffFrac = input.cutoff_fraction ?? 0.5;

  const masteredCount = s.mastery.mastered_concepts.length;
  const mastery_breadth = clamp01(masteredCount / syllabusSize);

  const masteryValues = Object.values(s.mastery.concept_mastery);
  const mastery_depth = masteryValues.length
    ? clamp01(masteryValues.reduce((a, b) => a + b, 0) / masteryValues.length)
    : 0;

  const practice_accuracy = clamp01(s.practice.accuracy);
  const mock_score = clamp01(
    Math.max(s.mocks.best_score, (s.mocks.best_score + s.mocks.last_score) / 2),
  );
  const consistency = clamp01(p.consistency);
  const revision_coverage = clamp01(
    s.revision.sessions > 0 ? Math.min(1, s.revision.sessions / 12) : 0,
  );

  const days = s.exam.days_to_exam;
  const time_readiness = typeof days === "number"
    ? clamp01(1 - Math.min(120, Math.max(0, days)) / 240) // closer = more "must-be-ready"
    : 0.4;

  const factors: ReadinessFactor[] = [
    { key: "mastery_breadth",  label: "Syllabus coverage",   value: mastery_breadth,  weight: W.mastery_breadth,  contribution: mastery_breadth  * W.mastery_breadth,  note: `${masteredCount}/${syllabusSize} concepts mastered` },
    { key: "mastery_depth",    label: "Concept depth",       value: mastery_depth,    weight: W.mastery_depth,    contribution: mastery_depth    * W.mastery_depth,    note: `avg mastery ${Math.round(mastery_depth * 100)}%` },
    { key: "practice_accuracy",label: "Practice accuracy",   value: practice_accuracy,weight: W.practice_accuracy,contribution: practice_accuracy* W.practice_accuracy,note: `${Math.round(practice_accuracy * 100)}% correct` },
    { key: "mock_score",       label: "Mock performance",    value: mock_score,       weight: W.mock_score,       contribution: mock_score       * W.mock_score,       note: `best ${Math.round(s.mocks.best_score * 100)}%` },
    { key: "consistency",      label: "Study consistency",   value: consistency,      weight: W.consistency,      contribution: consistency      * W.consistency,      note: `${Math.round(consistency * 100)}% adherence` },
    { key: "revision_coverage",label: "Revision coverage",   value: revision_coverage,weight: W.revision_coverage,contribution: revision_coverage* W.revision_coverage,note: `${s.revision.sessions} sessions logged` },
    { key: "time_readiness",   label: "Exam proximity",      value: time_readiness,   weight: W.time_readiness,   contribution: time_readiness   * W.time_readiness,   note: typeof days === "number" ? `${days} days to exam` : "exam date unset" },
  ];

  const score = clamp01(factors.reduce((sum, f) => sum + f.contribution, 0));
  const band = bandOf(score);
  const projected_marks = +(score * maxMarks).toFixed(1);
  const projected_percentile = toPercentile(score);

  // Cutoff probability: logistic centered on cutoff fraction.
  const cutoff_probability = clamp01(
    1 / (1 + Math.exp(-(score - cutoffFrac) * 10)),
  );

  const stability = mockStability(input.mock_history ?? [s.mocks.last_score, s.mocks.best_score]);
  const dataCompleteness = clamp01(
    (masteryValues.length > 0 ? 0.4 : 0) +
    (s.practice.questions_answered > 0 ? 0.3 : 0) +
    ((s.mocks.attempts ?? 0) > 0 ? 0.3 : 0),
  );
  const confidence = clamp01(0.5 * dataCompleteness + 0.5 * stability);

  const sorted = [...factors].sort((a, b) => b.contribution - a.contribution);
  const strengths = sorted.slice(0, 2).filter((f) => f.value >= 0.6).map((f) => f.label);
  const gaps = [...factors]
    .sort((a, b) => a.value - b.value)
    .slice(0, 3)
    .filter((f) => f.value < 0.6)
    .map((f) => f.label);

  const recommendations: string[] = [];
  if (mastery_breadth < 0.5) recommendations.push("Broaden coverage — prioritize untouched high-weightage chapters.");
  if (mastery_depth < 0.55) recommendations.push("Deepen weak concepts with targeted practice + spaced review.");
  if (practice_accuracy < 0.6) recommendations.push("Slow down on practice; audit error patterns before adding volume.");
  if (mock_score < 0.5) recommendations.push("Add one sectional mock per week to close the exam-condition gap.");
  if (consistency < 0.6) recommendations.push("Protect a fixed daily minimum block; consistency compounds readiness.");
  if (revision_coverage < 0.4) recommendations.push("Schedule spaced revisions of mastered concepts to prevent decay.");
  if (typeof days === "number" && days < 45 && score < 0.55) {
    recommendations.push("Switch to exam-mode: high-weightage revision + daily mixed mocks.");
  }

  const assumptions: string[] = [
    `Syllabus size assumed = ${syllabusSize} concepts`,
    `Max marks assumed = ${maxMarks}`,
    `Cutoff assumed = ${Math.round(cutoffFrac * 100)}% of max marks`,
    "Percentile derived via logistic curve on readiness score",
    "Cutoff probability assumes recent performance continues to exam day",
  ];

  const projection: ReadinessProjection = {
    score,
    band,
    projected_marks,
    projected_percentile,
    cutoff_probability,
    confidence,
    factors,
    strengths,
    gaps,
    recommendations,
    assumptions,
  };

  publishMentorEvent({
    user_id: input.user_id,
    name: "mentor.readiness.updated",
    payload: {
      score,
      band,
      projected_marks,
      projected_percentile,
      cutoff_probability,
      confidence,
    },
  });

  return projection;
}
