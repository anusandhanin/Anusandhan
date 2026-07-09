/**
 * Spaced Repetition — mastery aggregation.
 *
 * Aggregates card-level confidence + retention into concept/topic/chapter/
 * subject/exam mastery scores. The KG consumer persists these; this
 * module publishes `mastery.updated` events with the fresh values.
 */

import { publishReviewEvent, REVIEW_EVENTS } from "./review-events";
import { memoryConfidence, retrievability, type MemoryState } from "./memory-model";

export type MasteryScope = "concept" | "topic" | "chapter" | "subject" | "exam";

export type CardMemorySnapshot = {
  card_id: string;
  memory: MemoryState;
  concept_ids: string[];
  topic?: string;
  chapter_id?: string;
  subject_id?: string;
  exam_id?: string;
  priority?: "low" | "normal" | "high";
};

export type MasteryScore = {
  scope: MasteryScope;
  key: string;              // concept_id / topic / chapter_id / subject_id / exam_id
  score: number;            // 0..1
  retention: number;        // avg current retention
  cards: number;
  weak_cards: number;
  updated_at: string;
};

const WEAK_THRESHOLD = 0.6;

function bucket(scope: MasteryScope, s: CardMemorySnapshot): string[] {
  switch (scope) {
    case "concept": return s.concept_ids;
    case "topic":   return s.topic ? [s.topic] : [];
    case "chapter": return s.chapter_id ? [s.chapter_id] : [];
    case "subject": return s.subject_id ? [s.subject_id] : [];
    case "exam":    return s.exam_id ? [s.exam_id] : [];
  }
}

export function computeMastery(
  snapshots: CardMemorySnapshot[],
  scope: MasteryScope,
  now = new Date(),
): MasteryScore[] {
  const groups = new Map<string, CardMemorySnapshot[]>();
  for (const s of snapshots) {
    for (const key of bucket(scope, s)) {
      const arr = groups.get(key) ?? [];
      arr.push(s);
      groups.set(key, arr);
    }
  }
  const out: MasteryScore[] = [];
  const ts = now.toISOString();
  for (const [key, cards] of groups) {
    let total = 0, ret = 0, weak = 0;
    for (const s of cards) {
      const conf = memoryConfidence(s.memory);
      const r = retrievability(s.memory, now);
      const weight = s.priority === "high" ? 1.5 : s.priority === "low" ? 0.75 : 1;
      total += conf * weight;
      ret += r;
      if (conf < WEAK_THRESHOLD) weak++;
    }
    const denom = cards.reduce((a, s) => a + (s.priority === "high" ? 1.5 : s.priority === "low" ? 0.75 : 1), 0) || 1;
    out.push({
      scope, key,
      score: Number((total / denom).toFixed(3)),
      retention: Number((ret / cards.length).toFixed(3)),
      cards: cards.length,
      weak_cards: weak,
      updated_at: ts,
    });
  }
  return out.sort((a, b) => a.score - b.score);
}

export function publishMasteryUpdates(input: {
  user_id: string;
  scores: MasteryScore[];
  correlation_id?: string;
}): void {
  for (const s of input.scores) {
    publishReviewEvent({
      user_id: input.user_id,
      name: REVIEW_EVENTS.MasteryUpdated,
      correlation_id: input.correlation_id,
      payload: {
        scope: s.scope,
        key: s.key,
        score: s.score,
        retention: s.retention,
        cards: s.cards,
        weak_cards: s.weak_cards,
      },
    });
  }
}
