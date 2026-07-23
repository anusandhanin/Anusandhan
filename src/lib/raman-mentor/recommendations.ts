// Raman Mentor — Ranked Recommendation Engine.
//
// Combines learning impact, exam importance, forgetting probability,
// current confidence, and available time into a single score. Purely
// deterministic — safe to call in render paths.

import { loadProfile } from "./knowledge-profile";
import type { ConceptRecord } from "./knowledge-profile";

export type Recommendation = {
  id: string;
  title: string;
  subject?: string;
  chapter?: string;
  action: "revise" | "learn" | "practice" | "mock" | "flashcards";
  estimateMin: number;
  score: number;             // 0..1
  reasons: string[];         // rank explanation
  concept?: ConceptRecord;
};

export type RankInputs = {
  timeAvailableMin?: number;         // e.g. 30
  examImportance?: Record<string, number>; // subject → 0..1
  syllabusPriority?: string[];       // ordered concept titles
};

const DAY = 24 * 60 * 60 * 1000;

/** Forgetting curve: fresh review ≈ 0, ~50% at 7d, ~90% at 30d. */
function forgettingProb(lastSeen: number, now: number): number {
  const days = Math.max(0, (now - lastSeen) / DAY);
  return 1 - Math.exp(-days / 10);
}

function actionFor(c: ConceptRecord): Recommendation["action"] {
  if (c.mastered && c.reviewCount === 0) return "flashcards";
  if (c.mastery >= 0.75) return "practice";
  if (c.mastery >= 0.45) return "revise";
  if (c.attempts >= 3) return "mock";
  return "learn";
}

function estimateMinutes(c: ConceptRecord): number {
  if (c.mastery >= 0.75) return 8;
  if (c.mastery >= 0.45) return 15;
  return 25;
}

export function rankRecommendations(inputs: RankInputs = {}): Recommendation[] {
  const { timeAvailableMin, examImportance = {}, syllabusPriority = [] } = inputs;
  const p = loadProfile();
  const now = Date.now();
  const priorityIdx = new Map(syllabusPriority.map((t, i) => [t.toLowerCase(), i]));

  const recs: Recommendation[] = Object.values(p.concepts).map((c) => {
    const impact = 1 - c.mastery;                              // more to gain when weaker
    const importance = examImportance[(c.subject ?? "").toLowerCase()] ?? 0.5;
    const forget = forgettingProb(c.lastSeenAt, now);
    const confidenceGap = c.confidence === "low" ? 1 : c.confidence === "medium" ? 0.6 : 0.2;
    const pri = priorityIdx.has(c.title.toLowerCase())
      ? 1 - (priorityIdx.get(c.title.toLowerCase()) ?? 0) / Math.max(1, syllabusPriority.length)
      : 0.4;
    const score = (
      0.30 * impact +
      0.25 * importance +
      0.20 * forget +
      0.15 * confidenceGap +
      0.10 * pri
    );
    const est = estimateMinutes(c);
    const reasons: string[] = [];
    if (forget > 0.5) reasons.push(`~${Math.round(forget * 100)}% likely to forget`);
    if (importance >= 0.7) reasons.push("high exam weight");
    if (confidenceGap >= 0.6) reasons.push("low confidence");
    if (impact >= 0.6) reasons.push("large mastery gap");
    if (pri >= 0.7) reasons.push("on your priority list");
    return {
      id: `rec-${c.id}`, title: c.title, subject: c.subject, chapter: c.chapter,
      action: actionFor(c), estimateMin: est, score, reasons, concept: c,
    };
  });

  let ranked = recs.sort((a, b) => b.score - a.score);
  if (timeAvailableMin && timeAvailableMin > 0) {
    // Greedy knapsack against the time budget.
    let budget = timeAvailableMin;
    ranked = ranked.filter((r) => {
      if (r.estimateMin <= budget) { budget -= r.estimateMin; return true; }
      return false;
    });
  }
  return ranked.slice(0, 12);
}
