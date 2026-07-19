/**
 * AI confidence surface. Every Raman recommendation ships with a
 * percentage, a plain-English reason, and 1–2 alternatives so the
 * student can trust *and* override.
 */

export type ConfidenceBand = "high" | "medium" | "low";

export interface RamanRecommendation {
  visualType: string;
  confidence: number; // 0–100
  reason: string;
  alternatives: { visualType: string; why: string }[];
}

export function bandFor(confidence: number): ConfidenceBand {
  if (confidence >= 85) return "high";
  if (confidence >= 65) return "medium";
  return "low";
}

export function formatConfidence(rec: RamanRecommendation): string {
  return `${Math.round(rec.confidence)}% confidence`;
}

/**
 * Deterministic mock so components render nicely before the live model
 * lands. Real engine (in phase 2) replaces this via the same signature.
 */
export function suggest(topic: string): RamanRecommendation {
  const lower = topic.toLowerCase();
  if (/(1[6-9]\d\d|20\d\d)/.test(lower) || lower.includes("history") || lower.includes("event")) {
    return {
      visualType: "Timeline",
      confidence: 92,
      reason: "Historical events with chronological dependency.",
      alternatives: [
        { visualType: "Story Mode", why: "Narrative retention for high-stakes recall." },
        { visualType: "Comparison", why: "If two eras must be contrasted." },
      ],
    };
  }
  if (lower.includes(" vs ") || lower.includes("compare") || lower.includes("versus")) {
    return {
      visualType: "Comparison",
      confidence: 89,
      reason: "Two entities with parallel attributes.",
      alternatives: [
        { visualType: "Mind Map", why: "If a single entity dominates." },
        { visualType: "Table", why: "For dense factual attributes." },
      ],
    };
  }
  return {
    visualType: "Mind Map",
    confidence: 74,
    reason: "Concept with several related branches.",
    alternatives: [
      { visualType: "Flowchart", why: "If the topic is a sequence." },
      { visualType: "Diagram", why: "If spatial structure matters." },
    ],
  };
}
