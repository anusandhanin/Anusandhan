/**
 * Validation runner — orchestrates every DPQT validator and produces one
 * consolidated ValidationReport.
 */

import type { CheckResult, ValidationReport } from "./types";
import { aggregateReport, now } from "./util";
import {
  validateCapabilities,
  validateKnowledge,
  validateJourneys,
  validateContent,
  validateAIIntegrations,
  validateSearchCoverage,
} from "./validators";
import type { ContentValidatorInput } from "./validators/content";
import type { AIIntegrationDescriptor } from "./validators/ai";

export interface RunnerInput {
  content?: ContentValidatorInput;
  ai?: AIIntegrationDescriptor[];
  extraChecks?: Array<() => CheckResult>;
}

export function runValidation(input: RunnerInput = {}): ValidationReport {
  const startedAt = now();
  const results: CheckResult[] = [
    validateCapabilities(),
    validateKnowledge(),
    validateJourneys(),
    validateContent(input.content),
    validateAIIntegrations(input.ai),
    validateSearchCoverage(),
    ...(input.extraChecks?.map((fn) => {
      try { return fn(); } catch (err) {
        return {
          id: `dpqt.extra.${fn.name || "anon"}`,
          name: fn.name || "extra check",
          category: "architecture" as const,
          status: "fail" as const,
          score: 0,
          durationMs: 0,
          findings: [{
            id: "dpqt.extra.threw",
            category: "architecture" as const,
            severity: "error" as const,
            message: (err as Error).message,
          }],
        };
      }
    }) ?? []),
  ];
  return aggregateReport(results, startedAt);
}
