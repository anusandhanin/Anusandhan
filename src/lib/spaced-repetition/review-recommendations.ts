/**
 * Spaced Repetition — AI coach recommendations.
 *
 * Turns memory + mastery signals into concrete recommendations the AI
 * Coach panel can render. Pure — the AI Orchestrator can extend these
 * with model-authored copy, but the shape is fixed.
 */

import { retrievability, memoryConfidence, type MemoryState } from "./memory-model";
import { recoveryDifficulty, daysUntilRetention } from "./forgetting-curve";
import type { CardMemorySnapshot, MasteryScore } from "./mastery";

export type Recommendation =
  | { kind: "review-now";       card_id: string; concept_ids: string[]; reason: string; urgency: number }
  | { kind: "review-later";     card_id: string; concept_ids: string[]; in_days: number; reason: string }
  | { kind: "focus-area";       scope: MasteryScore["scope"]; key: string; score: number; reason: string }
  | { kind: "recovery-plan";    card_id: string; concept_ids: string[]; difficulty: string; steps: string[] }
  | { kind: "exam-strategy";    weak_concepts: string[]; strong_concepts: string[]; suggested_minutes: number }
  | { kind: "weak-concept";     concept_id: string; score: number; card_count: number };

const WEAK = 0.5;

export function recommend(input: {
  snapshots: CardMemorySnapshot[];
  mastery?: MasteryScore[];
  exam_important_concept_ids?: string[];
  now?: Date;
  limit?: number;
}): Recommendation[] {
  const now = input.now ?? new Date();
  const critical = new Set(input.exam_important_concept_ids ?? []);
  const out: Recommendation[] = [];

  for (const s of input.snapshots) {
    const r = retrievability(s.memory, now);
    const conf = memoryConfidence(s.memory);
    const isCritical = s.concept_ids.some(c => critical.has(c));
    if (r < 0.4 || (isCritical && r < 0.7)) {
      out.push({
        kind: "review-now",
        card_id: s.card_id,
        concept_ids: s.concept_ids,
        reason: isCritical ? "Exam-critical concept slipping" : "Retention below 40%",
        urgency: Number(Math.max(0, 1 - r).toFixed(3)),
      });
    } else if (conf > 0.7 && r > 0.85) {
      const inDays = Math.max(1, Math.round(daysUntilRetention(s.memory, 0.75)));
      out.push({
        kind: "review-later",
        card_id: s.card_id,
        concept_ids: s.concept_ids,
        in_days: inDays,
        reason: "Strong recall — defer to reduce load",
      });
    }
    if (s.memory.lapses >= 3 && r < 0.6) {
      out.push({
        kind: "recovery-plan",
        card_id: s.card_id,
        concept_ids: s.concept_ids,
        difficulty: recoveryDifficulty(s.memory, now),
        steps: recoverySteps(s.memory),
      });
    }
  }

  for (const m of input.mastery ?? []) {
    if (m.score < WEAK) {
      out.push({
        kind: "focus-area",
        scope: m.scope,
        key: m.key,
        score: m.score,
        reason: `${m.weak_cards}/${m.cards} cards weak`,
      });
    }
  }

  const weakConceptScores = (input.mastery ?? [])
    .filter(m => m.scope === "concept" && m.score < WEAK)
    .sort((a, b) => a.score - b.score);

  for (const w of weakConceptScores.slice(0, 10)) {
    out.push({ kind: "weak-concept", concept_id: w.key, score: w.score, card_count: w.cards });
  }

  const examConcepts = weakConceptScores.filter(w => critical.has(w.key)).map(w => w.key);
  const strongConcepts = (input.mastery ?? [])
    .filter(m => m.scope === "concept" && m.score >= 0.8)
    .map(m => m.key);
  if (examConcepts.length || critical.size) {
    out.push({
      kind: "exam-strategy",
      weak_concepts: examConcepts,
      strong_concepts: strongConcepts.slice(0, 10),
      suggested_minutes: Math.min(90, 15 + examConcepts.length * 6),
    });
  }

  return out.slice(0, input.limit ?? 25);
}

function recoverySteps(m: MemoryState): string[] {
  const steps = [
    "Re-read the linked note or Reader section.",
    "Attempt an easier variant of the card.",
    "Space three short reviews across today.",
  ];
  if (m.lapses >= 5) steps.push("Ask Raman for an alternate explanation.");
  return steps;
}
