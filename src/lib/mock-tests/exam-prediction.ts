/**
 * Pre-exam predictions — grounded in ExamMemory, never fabricated.
 *
 * All outputs include a `confidence` and `basis` so the UI can honestly
 * communicate "we've seen enough of you to say this" vs. "this is a
 * bootstrap estimate".
 */

import type { MockTest } from "@/lib/mock-tests";
import type { ExamMemory, DifficultyLevel } from "./exam-memory";

export type PredictionConfidence = "bootstrap" | "learning" | "confident";

export interface PreExamPrediction {
  predictedScorePct: number;
  predictedScorePoints: number;
  predictedPercentile: number;
  readinessPct: number;
  confidence: PredictionConfidence;

  recommendedDurationMin: number;
  recommendedDifficulty: DifficultyLevel;
  recommendedQuestionCount: number;
  recommendedPresetHint: string | null;

  basis: string[]; // human-readable reasons ("Based on 12 previous mocks")
}

function tierFor(memory: ExamMemory): PredictionConfidence {
  if (memory.totalMocks >= 5) return "confident";
  if (memory.totalMocks >= 2) return "learning";
  return "bootstrap";
}

export function predictForMock(test: MockTest, memory: ExamMemory): PreExamPrediction {
  const tier = tierFor(memory);
  const basis: string[] = [];

  // Aggregate topic accuracy weighted by how many questions of that topic appear here
  const totalMarks = test.questions.reduce((s, q) => s + (q.marks || 0), 0);
  let expectedMarks = 0;
  let coveredQ = 0;
  const topicIndex = new Map(memory.topics.map((t) => [t.key.toLowerCase(), t]));
  const diffIndex = new Map(memory.difficulty.map((d) => [d.level, d]));

  for (const q of test.questions) {
    const key = (q.topic || q.subject || "General").toLowerCase();
    const tm = topicIndex.get(key);
    const dm = diffIndex.get(q.difficulty);
    let pCorrect: number;
    if (tm && tm.attempts >= 2) {
      pCorrect = tm.accuracy / 100;
      coveredQ++;
    } else if (dm && dm.attempts >= 3) {
      pCorrect = dm.accuracy / 100;
    } else {
      // bootstrap prior — favor medium 55%, easy 70%, hard 40%
      pCorrect = q.difficulty === "easy" ? 0.7 : q.difficulty === "hard" ? 0.4 : 0.55;
    }
    // Guessing penalty (negative marking)
    const wrongProb = 1 - pCorrect;
    const marks = q.marks || 0;
    const neg = q.negative || 0;
    expectedMarks += pCorrect * marks - wrongProb * neg * 0.65; // assume 65% attempt rate on unsure
  }

  const predictedScorePoints = Math.round(Math.max(0, expectedMarks));
  const predictedScorePct = totalMarks ? Math.round((predictedScorePoints / totalMarks) * 100) : 0;

  // Percentile: map score % to a rough curve, dampened by confidence tier
  const percentileCurve = (pct: number) => {
    if (pct >= 90) return 98;
    if (pct >= 80) return 92;
    if (pct >= 70) return 82;
    if (pct >= 60) return 70;
    if (pct >= 50) return 56;
    if (pct >= 40) return 42;
    if (pct >= 30) return 28;
    return Math.max(5, Math.round(pct * 0.6));
  };
  const predictedPercentile = percentileCurve(predictedScorePct);

  // Readiness = blend of predicted %, coverage, and recent trend
  const coverageRatio = test.questions.length ? coveredQ / test.questions.length : 0;
  const trendBoost = Math.max(-10, Math.min(10, memory.accuracyTrend7d));
  const readinessPct = Math.max(
    0,
    Math.min(100, Math.round(predictedScorePct * 0.65 + coverageRatio * 25 + trendBoost + (tier === "confident" ? 5 : 0))),
  );

  // Duration recommendation — based on average sec/q for this difficulty mix, or the test's own duration
  const avgSecPerQ =
    test.questions.reduce((s, q) => {
      const level = q.difficulty;
      const measured = memory.avgSecPerQByDifficulty[level];
      return s + (measured || q.estimatedSeconds || 60);
    }, 0) / Math.max(1, test.questions.length);
  const recommendedDurationMin = Math.max(
    5,
    Math.round((avgSecPerQ * test.questions.length) / 60),
  );

  // Recommended difficulty for their NEXT mock (not this one) — nudge toward growth
  const currentPref = memory.preferredDifficulty;
  const recommendedDifficulty: DifficultyLevel =
    currentPref === "easy" ? "medium" : currentPref === "medium" ? "medium" : "hard";

  // Recommended question count — anchor to average successful session
  const recommendedQuestionCount = memory.averageAttemptDurationMin > 0
    ? Math.max(10, Math.min(60, Math.round(memory.averageAttemptDurationMin * 1.4)))
    : 20;

  // Preset hint — surface a weak topic if we have one
  const recommendedPresetHint = memory.frequentlyWrongConcepts[0] ?? null;

  if (memory.totalMocks > 0) basis.push(`Based on ${memory.totalMocks} previous mock${memory.totalMocks > 1 ? "s" : ""}`);
  if (coveredQ > 0) basis.push(`${coveredQ}/${test.questions.length} topics you've practiced before`);
  if (memory.accuracyTrend7d !== 0) {
    const dir = memory.accuracyTrend7d > 0 ? "up" : "down";
    basis.push(`Accuracy trending ${dir} ${Math.abs(memory.accuracyTrend7d)}pp this week`);
  }
  if (tier === "bootstrap") basis.push("Estimates will sharpen after a few mocks");

  return {
    predictedScorePct,
    predictedScorePoints,
    predictedPercentile,
    readinessPct,
    confidence: tier,
    recommendedDurationMin,
    recommendedDifficulty,
    recommendedQuestionCount,
    recommendedPresetHint,
    basis,
  };
}
