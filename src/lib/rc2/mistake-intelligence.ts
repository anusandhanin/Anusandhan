/**
 * RC2 Mistake Intelligence — deterministic classifier for
 * mistake events. Consumes existing mistake records; emits a
 * learner-facing classification with a rationale.
 */

import type { ClassifiedMistake, MistakeClass } from "./types";

export interface MistakeInput {
  id: string;
  conceptId?: string;
  isRepeat?: boolean;
  timeSpentSec?: number;
  expectedTimeSec?: number;
  confidence?: number;      // 0..1 self-reported at answer time
  correct?: boolean;        // false expected
  answerText?: string;
  correctText?: string;
  errorType?: "numeric" | "text" | "mcq";
  occurredAt?: string;
}

function classify(m: MistakeInput): { cls: MistakeClass; reason: string; conf: number } {
  if (m.isRepeat) {
    return { cls: "repeated-misconception", reason: "Same concept missed multiple times", conf: 0.85 };
  }
  if (m.expectedTimeSec && m.timeSpentSec && m.timeSpentSec < m.expectedTimeSec * 0.4) {
    return { cls: "careless", reason: "Answered far faster than expected", conf: 0.7 };
  }
  if (m.expectedTimeSec && m.timeSpentSec && m.timeSpentSec > m.expectedTimeSec * 1.6) {
    return { cls: "time-pressure", reason: "Ran out of processing time", conf: 0.6 };
  }
  if (m.errorType === "numeric") {
    return { cls: "calculation", reason: "Numeric-answer mismatch pattern", conf: 0.7 };
  }
  if (typeof m.confidence === "number" && m.confidence > 0.7) {
    return {
      cls: "concept-misunderstanding",
      reason: "High confidence + wrong answer suggests a misconception",
      conf: 0.75,
    };
  }
  if (typeof m.confidence === "number" && m.confidence < 0.3) {
    return { cls: "memory-lapse", reason: "Low confidence recall failure", conf: 0.6 };
  }
  return { cls: "misinterpretation", reason: "Answer diverged from expected reading", conf: 0.4 };
}

export function classifyMistake(m: MistakeInput): ClassifiedMistake {
  const { cls, reason, conf } = classify(m);
  return {
    id: m.id,
    conceptId: m.conceptId,
    class: cls,
    rationale: reason,
    confidence: conf,
    occurredAt: m.occurredAt ?? new Date().toISOString(),
  };
}

export function classifyMany(list: MistakeInput[]): ClassifiedMistake[] {
  // second pass: promote to repeated-misconception when the same
  // concept appears >= 3 times.
  const counts = new Map<string, number>();
  for (const m of list) if (m.conceptId) counts.set(m.conceptId, (counts.get(m.conceptId) ?? 0) + 1);
  return list.map((m) => {
    const base = classifyMistake(m);
    if (m.conceptId && (counts.get(m.conceptId) ?? 0) >= 3 && base.class !== "repeated-misconception") {
      return {
        ...base,
        class: "repeated-misconception",
        rationale: `${base.rationale}; concept missed ${counts.get(m.conceptId)}× recently`,
        confidence: Math.max(base.confidence, 0.8),
      };
    }
    return base;
  });
}

export function mistakeTrend(list: ClassifiedMistake[]): Record<MistakeClass, number> {
  const acc: Record<MistakeClass, number> = {
    "concept-misunderstanding": 0, careless: 0, calculation: 0,
    "memory-lapse": 0, "time-pressure": 0, misinterpretation: 0,
    "repeated-misconception": 0,
  };
  for (const m of list) acc[m.class] += 1;
  return acc;
}
