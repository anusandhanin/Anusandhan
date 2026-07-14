/**
 * AI validator — verifies that Raman / AI-generated outputs respect
 * platform contracts: reference canonical concepts, emit learning events,
 * carry LearningContext / LearningIntent, and use canonical explanations.
 *
 * Callers pass a bundle describing what an AI integration produces; the
 * validator returns a structured report.
 */

import type { CheckResult, Finding } from "../types";
import { buildResult, finding, now } from "../util";

export interface AIIntegrationDescriptor {
  id: string;                            // e.g. "raman.tutor", "raman.mentor"
  emitsEvents: string[];                 // event names emitted
  referencesConcepts: boolean;
  respectsLearningContext: boolean;
  respectsLearningIntent: boolean;
  usesCanonicalExplanations: boolean;
  duplicatesPromptLogic?: boolean;
  outputSchemaVersion?: string;
}

const REQUIRED_EVENTS = ["capability.launched", "capability.completed"];

export function validateAIIntegrations(
  integrations: AIIntegrationDescriptor[] = [],
): CheckResult {
  const startedAt = now();
  const findings: Finding[] = [];

  if (integrations.length === 0) {
    findings.push(finding("ai.none", "ai", "info",
      "No AI integrations supplied; validator ran a no-op."));
  }

  for (const ai of integrations) {
    if (!ai.referencesConcepts) {
      findings.push(finding("ai.concepts.missing", "ai", "error",
        `${ai.id}: outputs do not reference canonical concept IDs`,
        { subject: ai.id, remediation: "Attach conceptId to responses via ULKL." }));
    }
    if (!ai.respectsLearningContext) {
      findings.push(finding("ai.context.missing", "ai", "error",
        `${ai.id}: does not consume LearningContext`, { subject: ai.id }));
    }
    if (!ai.respectsLearningIntent) {
      findings.push(finding("ai.intent.missing", "ai", "warn",
        `${ai.id}: does not honor LearningIntent`, { subject: ai.id }));
    }
    if (!ai.usesCanonicalExplanations) {
      findings.push(finding("ai.explanations.custom", "ai", "warn",
        `${ai.id}: uses ad-hoc explanations instead of canonical templates`,
        { subject: ai.id }));
    }
    if (ai.duplicatesPromptLogic) {
      findings.push(finding("ai.prompt.duplicated", "ai", "error",
        `${ai.id}: duplicates prompt logic instead of reusing shared prompts`,
        { subject: ai.id }));
    }
    const missing = REQUIRED_EVENTS.filter((e) => !ai.emitsEvents.includes(e));
    if (missing.length) {
      findings.push(finding("ai.events.missing", "ai", "warn",
        `${ai.id}: does not emit required events: ${missing.join(", ")}`,
        { subject: ai.id }));
    }
  }

  return buildResult({
    id: "dpqt.ai.contracts",
    name: "AI integration contracts",
    category: "ai",
    findings,
    startedAt,
    metadata: { count: integrations.length },
  });
}
