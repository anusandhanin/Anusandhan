/**
 * Revision intelligence — mastery overlay + spaced revision hints.
 * Consumers pass per-concept scores; the module bands them for UI.
 */

export type MasteryBand = "weak" | "developing" | "strong" | "mastered";

export interface ConceptMastery {
  concept: string;
  /** 0–100 aggregate mastery from Flashcards, Quiz, Mocks. */
  score: number;
  /** Times the concept was forgotten across surfaces. */
  forgottenCount: number;
  /** Latest mistake timestamp (ms since epoch), if any. */
  lastMistakeAt?: number;
  /** Due-for-revision timestamp from SM-2. */
  dueAt?: number;
}

export function bandFor(score: number): MasteryBand {
  if (score >= 90) return "mastered";
  if (score >= 75) return "strong";
  if (score >= 50) return "developing";
  return "weak";
}

export interface HighlightSpec {
  concept: string;
  band: MasteryBand;
  reason: string;
  priority: number; // higher = redder
}

export function highlightsFor(concepts: ConceptMastery[]): HighlightSpec[] {
  const now = Date.now();
  return concepts
    .map((c) => {
      const band = bandFor(c.score);
      const overdue = c.dueAt && c.dueAt <= now;
      const recentMistake = c.lastMistakeAt && now - c.lastMistakeAt < 1000 * 60 * 60 * 24 * 3;
      const priority =
        (band === "weak" ? 3 : band === "developing" ? 2 : band === "strong" ? 1 : 0) +
        (overdue ? 2 : 0) + (recentMistake ? 1 : 0) + Math.min(c.forgottenCount, 3);
      const reason =
        band === "weak" ? "Weak — revisit before your next quiz."
        : overdue ? "Due for spaced revision today."
        : recentMistake ? "You missed this recently."
        : band === "developing" ? "Developing — one more pass will help."
        : band === "strong" ? "Strong — quick glance is enough."
        : "Mastered — no action needed.";
      return { concept: c.concept, band, reason, priority };
    })
    .sort((a, b) => b.priority - a.priority);
}
