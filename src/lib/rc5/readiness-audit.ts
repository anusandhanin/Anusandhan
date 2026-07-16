/**
 * RC5 — Production-readiness audit.
 *
 * Deterministic self-check the release process can run against a
 * recommendation snapshot to guarantee we ship coherent output.
 */

import type { Recommendation } from "./types";
import { fingerprintInputs, generateRecommendations } from "./recommendation-engine";
import type { RecommendationInputs } from "./types";

export type ReadinessIssue = {
  code: "conflict" | "missing-reason" | "missing-confidence" | "non-deterministic";
  message: string;
  ids?: string[];
};

export type ReadinessReport = { ok: boolean; issues: ReadinessIssue[] };

export function auditRecommendations(recs: Recommendation[]): ReadinessIssue[] {
  const issues: ReadinessIssue[] = [];
  const missingReason = recs.filter((r) => !r.reasons?.length).map((r) => r.id);
  if (missingReason.length) issues.push({ code: "missing-reason", message: "Every recommendation must include at least one reason.", ids: missingReason });
  const missingConf = recs.filter((r) => !r.confidence).map((r) => r.id);
  if (missingConf.length) issues.push({ code: "missing-confidence", message: "Every recommendation must include a confidence level.", ids: missingConf });

  // Simple conflict: same dedupeKey appearing more than once
  const seen = new Map<string, string[]>();
  for (const r of recs) {
    if (!r.dedupeKey) continue;
    seen.set(r.dedupeKey, [...(seen.get(r.dedupeKey) ?? []), r.id]);
  }
  for (const [key, ids] of seen) if (ids.length > 1) {
    issues.push({ code: "conflict", message: `Duplicate recommendation for ${key}.`, ids });
  }

  return issues;
}

export function verifyDeterminism(inputs: RecommendationInputs): ReadinessIssue[] {
  const a = JSON.stringify(generateRecommendations(inputs));
  const b = JSON.stringify(generateRecommendations(inputs));
  if (a !== b) return [{ code: "non-deterministic", message: `Engine returned different output for identical inputs (${fingerprintInputs(inputs)}).` }];
  return [];
}

export function auditReadiness(inputs: RecommendationInputs): ReadinessReport {
  const recs = generateRecommendations(inputs);
  const issues = [...auditRecommendations(recs), ...verifyDeterminism(inputs)];
  return { ok: issues.length === 0, issues };
}
