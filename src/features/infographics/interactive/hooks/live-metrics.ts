/**
 * Live Learning Metrics — bottom-bar telemetry aggregator.
 */

import type { MicroQuizResult } from "../quiz/micro-quiz";
import type { InteractiveSession } from "../types";

export interface LiveMetrics {
  readingProgress: number; // 0..1
  timeSpentSec: number;
  conceptsMastered: number;
  quizScore: number;       // 0..1
  flashcardsCompleted: number;
  revisionDue: number;
  estimatedCompletionSec: number;
}

export interface MetricsInput {
  session: InteractiveSession;
  totalNodes: number;
  quizResults: MicroQuizResult[];
  flashcardsDone: number;
  masteredConcepts: number;
  revisionDue: number;
  perNodeSec?: number;
}

export function computeMetrics(input: MetricsInput): LiveMetrics {
  const exposed = Array.isArray(input.session.exposedNodeIds)
    ? input.session.exposedNodeIds.length
    : input.session.exposedNodeIds.size;
  const progress = input.totalNodes ? exposed / input.totalNodes : 0;
  const correct = input.quizResults.filter((r) => r.correct).length;
  const quizScore = input.quizResults.length ? correct / input.quizResults.length : 0;
  const per = input.perNodeSec ?? 25;
  const remainingNodes = Math.max(0, input.totalNodes - exposed);
  return {
    readingProgress: progress,
    timeSpentSec: input.session.durationSec,
    conceptsMastered: input.masteredConcepts,
    quizScore,
    flashcardsCompleted: input.flashcardsDone,
    revisionDue: input.revisionDue,
    estimatedCompletionSec: remainingNodes * per,
  };
}
