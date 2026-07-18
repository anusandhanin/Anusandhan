/**
 * Session reflection — turns a stream of ratings into a short human
 * summary: what struggled, what improved, and what Raman recommends
 * for tomorrow.
 */

import type { Flashcard, Confidence } from "..";

export type Reflection = {
  struggled: string[];
  improved: string[];
  mastered: string[];
  recommendNext: string | null;
  headline: string;
};

export function computeReflection(
  history: { card: Flashcard; confidence: Confidence }[],
): Reflection {
  const struggled = new Map<string, number>();
  const improved = new Map<string, number>();
  const mastered = new Map<string, number>();

  for (const { card, confidence } of history) {
    const label = topicLabel(card);
    if (confidence === "again") bump(struggled, label);
    else if (confidence === "hard") bump(struggled, label);
    else if (confidence === "good") bump(improved, label);
    else if (confidence === "easy") {
      bump(improved, label);
      if (card.review.mastered) bump(mastered, label);
    }
  }

  // A label that appears mostly as "struggled" shouldn't also be "improved".
  for (const key of Array.from(improved.keys())) {
    if ((struggled.get(key) ?? 0) > (improved.get(key) ?? 0)) improved.delete(key);
  }

  const struggledList = topN(struggled, 3);
  const improvedList = topN(improved, 3);
  const masteredList = topN(mastered, 3);

  const recommendNext =
    struggledList[0] ??
    (improvedList[0] ? adjacent(improvedList[0]) : null);

  const headline =
    struggledList.length && improvedList.length
      ? "Real progress today — a couple of concepts still need care."
      : improvedList.length
      ? "Beautifully done. Everything you touched moved forward."
      : struggledList.length
      ? "Tough set. Tomorrow we rebuild these gently."
      : "Session complete.";

  return {
    struggled: struggledList,
    improved: improvedList,
    mastered: masteredList,
    recommendNext,
    headline,
  };
}

function bump(m: Map<string, number>, key: string): void {
  m.set(key, (m.get(key) ?? 0) + 1);
}

function topN(m: Map<string, number>, n: number): string[] {
  return Array.from(m.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k]) => k);
}

function topicLabel(card: Flashcard): string {
  return card.topic ?? card.chapter_id ?? card.subject_id ?? card.tags[0] ?? "This concept";
}

function adjacent(label: string): string {
  // Placeholder heuristic — recommend "next" concept by name pattern.
  return label;
}
