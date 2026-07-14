/**
 * Journey validator — inspects ALJE journey library for structural issues.
 */
import { journeyLibrary } from "@/lib/learning-journeys";
import { learningCapabilityRegistry } from "@/lib/learning-capabilities";
import type { CheckResult, Finding } from "../types";
import { buildResult, finding, now } from "../util";

export function validateJourneys(): CheckResult {
  const startedAt = now();
  const journeys = typeof journeyLibrary?.list === "function" ? journeyLibrary.list() : [];
  const findings: Finding[] = [];
  const seen = new Set<string>();
  const knownCapabilities = new Set(learningCapabilityRegistry.list().map((c) => c.id));

  for (const j of journeys) {
    if (!j.id) {
      findings.push(finding("journey.id.missing", "journey", "error", "Journey missing id"));
      continue;
    }
    if (seen.has(j.id)) {
      findings.push(finding("journey.duplicate.id", "journey", "error",
        `Duplicate journey id: ${j.id}`, { subject: j.id }));
    }
    seen.add(j.id);
    if (!j.title) findings.push(finding("journey.title.missing", "journey", "warn",
      `Journey '${j.id}' missing title`, { subject: j.id }));
    if (!j.steps?.length) {
      findings.push(finding("journey.steps.empty", "journey", "error",
        `Journey '${j.id}' has no steps`, { subject: j.id }));
    } else {
      const stepIds = new Set<string>();
      for (const s of j.steps) {
        if (!s.id) findings.push(finding("journey.step.id.missing", "journey", "error",
          `Journey '${j.id}' has a step without id`, { subject: j.id }));
        if (s.id && stepIds.has(s.id))
          findings.push(finding("journey.step.duplicate", "journey", "error",
            `Journey '${j.id}' has duplicate step id '${s.id}'`, { subject: j.id }));
        if (s.id) stepIds.add(s.id);
        if (knownCapabilities.size && s.capability && !knownCapabilities.has(s.capability)) {
          findings.push(finding("journey.step.capability.unknown", "journey", "warn",
            `Journey '${j.id}' step '${s.id}' references unregistered capability '${s.capability}'`,
            { subject: j.id }));
        }
      }
    }
    if (!j.estimatedMinutes || j.estimatedMinutes[1] < j.estimatedMinutes[0]) {
      findings.push(finding("journey.estimate.invalid", "journey", "warn",
        `Journey '${j.id}' has invalid estimatedMinutes`, { subject: j.id }));
    }
  }

  if (journeys.length === 0) {
    findings.push(finding("journey.library.empty", "journey", "warn",
      "Journey library is empty — ALJE cannot generate journeys."));
  }

  return buildResult({
    id: "dpqt.journey.integrity",
    name: "Journey integrity",
    category: "journey",
    findings,
    startedAt,
    metadata: { count: journeys.length },
  });
}
