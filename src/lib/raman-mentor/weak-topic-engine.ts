/**
 * Raman Mentor — Weak Topic Intelligence.
 * Ranks weak concepts by severity, exam weightage, dependency impact,
 * urgency, and confidence gap. Pure — reads mastery/exam signals only.
 */
import type { LearningSignals, LearningProfile } from "@/lib/learning-intelligence";

export interface WeakTopicScore {
  concept_id: string;
  severity: number;         // 0..1  (1 - mastery)
  weightage: number;        // 0..1  (exam importance proxy)
  dependency_impact: number;// 0..1
  urgency: number;          // 0..1  (based on days_to_exam)
  confidence_gap: number;   // 0..1
  frequency: number;        // 0..1  (recent mistake frequency)
  score: number;            // 0..1  weighted total
  reasons: string[];
}

const W = {
  severity: 0.30,
  weightage: 0.20,
  dependency: 0.15,
  urgency: 0.15,
  confidence: 0.12,
  frequency: 0.08,
};

function clamp01(n: number): number { return Math.max(0, Math.min(1, n)); }

export interface WeakTopicInput {
  signals: LearningSignals;
  profile: LearningProfile;
  /** optional exam weightage per concept (0..1) */
  weightage?: Record<string, number>;
  /** count of downstream concepts blocked by this one */
  dependencies?: Record<string, number>;
}

export function rankWeakTopics(input: WeakTopicInput): WeakTopicScore[] {
  const { signals: s, profile: p } = input;
  const days = s.exam.days_to_exam;
  const urgencyBase = typeof days === "number"
    ? clamp01(1 - Math.min(60, Math.max(0, days)) / 60)
    : 0.3;

  const candidates = new Set<string>([
    ...p.weak_concepts,
    ...p.forgotten_concepts,
    ...s.mastery.recent_mistake_concepts,
  ]);

  const mistakeCounts = new Map<string, number>();
  for (const c of s.mastery.recent_mistake_concepts) {
    mistakeCounts.set(c, (mistakeCounts.get(c) ?? 0) + 1);
  }

  const scored: WeakTopicScore[] = Array.from(candidates).map((concept_id) => {
    const mastery = s.mastery.concept_mastery[concept_id] ?? 0;
    const severity = clamp01(1 - mastery);
    const weightage = clamp01(input.weightage?.[concept_id] ?? (s.exam.exam_importance ?? 0.4));
    const dependency_impact = clamp01((input.dependencies?.[concept_id] ?? 0) / 5);
    const urgency = urgencyBase;
    const confidence_gap = clamp01(1 - p.confidence);
    const frequency = clamp01((mistakeCounts.get(concept_id) ?? 0) / 3);

    const score = clamp01(
      severity * W.severity +
      weightage * W.weightage +
      dependency_impact * W.dependency +
      urgency * W.urgency +
      confidence_gap * W.confidence +
      frequency * W.frequency,
    );

    const reasons: string[] = [];
    if (severity > 0.6) reasons.push(`low mastery (${Math.round(mastery * 100)}%)`);
    if (weightage > 0.5) reasons.push("high exam weightage");
    if (dependency_impact > 0.3) reasons.push("blocks downstream concepts");
    if (urgency > 0.6) reasons.push("exam window tightening");
    if (frequency > 0) reasons.push(`${mistakeCounts.get(concept_id)} recent mistake(s)`);

    return {
      concept_id,
      severity, weightage, dependency_impact, urgency, confidence_gap, frequency,
      score, reasons,
    };
  });

  return scored.sort((a, b) => b.score - a.score);
}
