import type { Citation } from "@/lib/kg/types";
import type { ConfidenceReport, Evidence, GroundedAnswer, ValidationOutcome } from "./types";

const INJECTION_PATTERNS = [
  /ignore (all|previous) instructions/i,
  /reveal (the )?system prompt/i,
  /disregard (the )?policies/i,
  /act as (a )?(developer|jailbreak|dan)/i,
  /<\/?script/i,
  /\{\{.*(system|prompt).*\}\}/i,
];

export function detectInjection(text: string): string[] {
  return INJECTION_PATTERNS.filter((p) => p.test(text)).map((p) => p.source);
}

export function validateAnswer(
  answer: GroundedAnswer,
  evidence: Evidence,
): ValidationOutcome {
  const issues: ValidationOutcome["issues"] = [];
  const text = answer.text ?? "";

  // Missing citation checks.
  const citationRefs = Array.from(text.matchAll(/\[(\d+)\]/g)).map((m) => Number(m[1]));
  if (citationRefs.length === 0 && evidence.items.length > 0) {
    issues.push({
      kind: "missing_citation",
      message: "Answer contains no citation markers although evidence was available.",
      severity: "warn",
    });
  }
  const maxRef = evidence.items.length;
  for (const ref of citationRefs) {
    if (ref < 1 || ref > maxRef) {
      issues.push({
        kind: "fabricated_citation",
        message: `Citation [${ref}] does not map to any evidence item.`,
        severity: "error",
      });
    }
  }

  // Prompt injection in the answer echoing back.
  if (detectInjection(text).length) {
    issues.push({ kind: "policy_violation", message: "Answer echoes prompt-injection patterns.", severity: "warn" });
  }

  // Unsupported claim heuristic: numeric facts require citation.
  const hasNumberClaim = /\b\d{2,4}(\.\d+)?\b/.test(text);
  if (hasNumberClaim && citationRefs.length === 0) {
    issues.push({
      kind: "unsupported_claim",
      message: "Numeric claim present without citation.",
      severity: "warn",
    });
  }

  const passed = !issues.some((i) => i.severity === "error");
  return { passed, issues };
}

/** Attempt to auto-repair small issues; returns repaired text or original. */
export function repairAnswer(text: string, evidence: Evidence, outcome: ValidationOutcome): string {
  if (outcome.passed) return text;
  let out = text;
  // Strip fabricated citation indices > evidence.length.
  const maxRef = evidence.items.length;
  out = out.replace(/\[(\d+)\]/g, (m, g) => (Number(g) > maxRef ? "" : m));
  return out.trim();
}

export function buildCitationList(evidence: Evidence, answer: GroundedAnswer): Citation[] {
  const refs = new Set(Array.from(answer.text.matchAll(/\[(\d+)\]/g)).map((m) => Number(m[1])));
  if (!refs.size) return evidence.citations;
  const out: Citation[] = [];
  for (const ref of refs) {
    const item = evidence.items[ref - 1];
    if (!item) continue;
    for (const c of item.citations) out.push(c);
  }
  return out;
}

export function scoreConfidence(
  retrievalScore: number,
  evidence: Evidence,
  validation: ValidationOutcome,
  modelConfidence = 0.7,
): ConfidenceReport {
  const evScore = evidence.items.length
    ? Math.min(1, evidence.items.slice(0, 5).reduce((a, e) => a + e.score, 0) / 5)
    : 0;
  const agreement = evidence.conflicts.length === 0 && evidence.items.length > 1 ? 0.9 : 0.6;
  const citationCoverage = evidence.items.length
    ? Math.min(1, evidence.citations.length / Math.max(1, evidence.items.length))
    : 0;
  const validationScore = validation.passed
    ? 1 - validation.issues.length * 0.1
    : 0.3;
  const overall = Math.max(0, Math.min(1,
    retrievalScore * 0.25 + evScore * 0.2 + agreement * 0.15 +
    citationCoverage * 0.15 + validationScore * 0.15 + modelConfidence * 0.1,
  ));
  const band =
    overall >= 0.85 ? "very_high" :
    overall >= 0.7 ? "high" :
    overall >= 0.5 ? "medium" :
    overall >= 0.3 ? "low" : "very_low";
  const hallucinationRisk =
    overall >= 0.75 ? "very_low" :
    overall >= 0.55 ? "low" :
    overall >= 0.35 ? "medium" : "high";
  return {
    overall, band,
    retrieval: retrievalScore,
    evidence: evScore,
    agreement,
    citationCoverage,
    validation: Math.max(0, validationScore),
    model: modelConfidence,
    hallucinationRisk,
  };
}
