/**
 * RC5 — AI answer grounding & quality guardrails.
 *
 * Small pure helpers used before showing generated educational content.
 * They classify the source of an answer, attach a confidence, and run
 * cheap checks for contradiction / duplication / unsupported claims.
 */

import type { Confidence, Evidence, EvidenceKind } from "./types";

export type GroundedAnswer = {
  text: string;
  confidence: Confidence;
  evidence: Evidence[];
  warnings: string[];           // populated by guardrails
};

const HEDGES = ["might", "may", "could", "possibly", "approximately", "around"];

export function classifyEvidence(sources: Array<{ kind: EvidenceKind; label: string; ref?: string; snippet?: string }>): Evidence[] {
  const rank: Record<EvidenceKind, number> = {
    "uploaded-material": 0,
    "knowledge-base": 1,
    "personalized-inference": 2,
    "general-knowledge": 3,
  };
  return [...sources].sort((a, b) => rank[a.kind] - rank[b.kind]);
}

export function confidenceFromEvidence(evidence: Evidence[]): Confidence {
  if (evidence.some((e) => e.kind === "uploaded-material" || e.kind === "knowledge-base")) return "high";
  if (evidence.some((e) => e.kind === "personalized-inference")) return "moderate";
  if (evidence.length === 0) return "needs-verification";
  return "moderate";
}

/** Fast contradiction/duplication/unsupported-claim linter. */
export function runGuardrails(text: string, evidence: Evidence[]): string[] {
  const warnings: string[] = [];
  const lines = text.split(/\n+/).map((s) => s.trim()).filter(Boolean);

  // Duplicates
  const seen = new Set<string>();
  for (const l of lines) {
    const k = l.toLowerCase();
    if (seen.has(k)) { warnings.push("Removed duplicate statement."); break; }
    seen.add(k);
  }

  // Naive contradiction: "always X" then "never X"
  const always = new Set<string>();
  const never = new Set<string>();
  for (const l of lines) {
    const a = l.match(/always\s+([a-z ]{3,30})/i)?.[1]?.trim().toLowerCase();
    const n = l.match(/never\s+([a-z ]{3,30})/i)?.[1]?.trim().toLowerCase();
    if (a) always.add(a);
    if (n) never.add(n);
  }
  for (const a of always) if (never.has(a)) { warnings.push(`Possible contradiction about “${a}”.`); break; }

  // Unsupported certainty
  const hasCertainty = /\b(certainly|definitely|guaranteed|100%)\b/i.test(text);
  if (hasCertainty && evidence.every((e) => e.kind === "general-knowledge" || e.kind === "personalized-inference")) {
    warnings.push("Certainty claim without grounded evidence — softening recommended.");
  }

  // Fake precision
  if (/\b9[0-9]\.[0-9]+%\s*(confident|accuracy)\b/i.test(text)) {
    warnings.push("Avoid fake precision like “97.3% confident”.");
  }

  return warnings;
}

export function buildGroundedAnswer(
  text: string,
  sources: Array<{ kind: EvidenceKind; label: string; ref?: string; snippet?: string }>,
): GroundedAnswer {
  const evidence = classifyEvidence(sources);
  const confidence = confidenceFromEvidence(evidence);
  const warnings = runGuardrails(text, evidence);
  const softened =
    confidence === "needs-verification" && !/verify|double-check/i.test(text)
      ? `${text}\n\nWorth verifying against your study material.`
      : text;
  return { text: softened, confidence, evidence, warnings };
}

export function shouldSoften(confidence: Confidence): boolean {
  return confidence !== "high";
}

export function hedgingCount(text: string): number {
  const t = text.toLowerCase();
  return HEDGES.reduce((n, h) => n + (t.includes(h) ? 1 : 0), 0);
}
