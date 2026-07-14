/**
 * Quality gates — CI-ready predicates. Each returns pass/fail + reasons.
 * Zero side effects. Meant to be wired into a CI pipeline as thin scripts.
 */

import { learningCapabilityRegistry } from "@/lib/learning-capabilities";
import { conceptRegistry } from "@/lib/learning-knowledge";
import { journeyLibrary } from "@/lib/learning-journeys";
import type { CheckResult, ValidationReport } from "./types";
import { runValidation } from "./runner";
import { scoreAllCapabilities } from "./integration-score";

export interface GateResult {
  gate: string;
  ok: boolean;
  reasons: string[];
}

export function gateNoDuplicateCapabilityIds(): GateResult {
  const seen = new Set<string>();
  const dupes: string[] = [];
  for (const c of learningCapabilityRegistry.list()) {
    if (seen.has(c.id)) dupes.push(c.id);
    seen.add(c.id);
  }
  return { gate: "no-duplicate-capability-ids", ok: dupes.length === 0, reasons: dupes.map((d) => `duplicate:${d}`) };
}

export function gateNoDuplicateConceptIds(): GateResult {
  const seen = new Set<string>();
  const dupes: string[] = [];
  for (const c of conceptRegistry?.list?.() ?? []) {
    if (seen.has(c.id)) dupes.push(c.id);
    seen.add(c.id);
  }
  return { gate: "no-duplicate-concept-ids", ok: dupes.length === 0, reasons: dupes.map((d) => `duplicate:${d}`) };
}

export function gateJourneysReferenceRegisteredCapabilities(): GateResult {
  const known = new Set(learningCapabilityRegistry.list().map((c) => c.id));
  const missing: string[] = [];
  for (const j of journeyLibrary?.list?.() ?? []) {
    for (const s of j.steps ?? []) {
      if (s.capability && !known.has(s.capability)) missing.push(`${j.id}:${s.capability}`);
    }
  }
  return { gate: "journeys-reference-registered-capabilities", ok: missing.length === 0, reasons: missing };
}

export function gateEveryCapabilityHasLaunch(): GateResult {
  const broken = learningCapabilityRegistry.list().filter((c) => typeof c.launch !== "function").map((c) => c.id);
  return { gate: "every-capability-has-launch", ok: broken.length === 0, reasons: broken };
}

export function gateMinimumIntegrationScore(min = 0.5): GateResult {
  const below = scoreAllCapabilities().filter((s) => s.overall < min);
  return {
    gate: `minimum-integration-score(${min})`,
    ok: below.length === 0,
    reasons: below.map((s) => `${s.capability}=${s.overall.toFixed(2)}`),
  };
}

export function gateValidationHasNoErrors(report?: ValidationReport | CheckResult[]): GateResult {
  const results = Array.isArray(report) ? report : (report ?? runValidation()).results;
  const failing = results.filter((r) => r.status === "fail").map((r) => r.id);
  return { gate: "validation-has-no-errors", ok: failing.length === 0, reasons: failing };
}

export const DEFAULT_GATES: Array<() => GateResult> = [
  gateNoDuplicateCapabilityIds,
  gateNoDuplicateConceptIds,
  gateJourneysReferenceRegisteredCapabilities,
  gateEveryCapabilityHasLaunch,
  () => gateMinimumIntegrationScore(0.5),
  () => gateValidationHasNoErrors(),
];

export function runQualityGates(gates: Array<() => GateResult> = DEFAULT_GATES): {
  ok: boolean;
  results: GateResult[];
} {
  const results = gates.map((g) => {
    try {
      return g();
    } catch (err) {
      return { gate: g.name || "anonymous", ok: false, reasons: [(err as Error).message] };
    }
  });
  return { ok: results.every((r) => r.ok), results };
}
