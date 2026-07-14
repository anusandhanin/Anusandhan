/**
 * Search validator — ensures every capability, journey, and concept is
 * discoverable via the search / recommendation layers.
 */

import { learningCapabilityRegistry } from "@/lib/learning-capabilities";
import { journeyLibrary } from "@/lib/learning-journeys";
import { conceptRegistry } from "@/lib/learning-knowledge";
import type { CheckResult, Finding } from "../types";
import { buildResult, finding, now } from "../util";

export function validateSearchCoverage(): CheckResult {
  const startedAt = now();
  const findings: Finding[] = [];
  const caps = learningCapabilityRegistry.list();
  for (const c of caps) {
    if (typeof c.searchIntents !== "function") {
      findings.push(finding("search.capability.missing", "search", "warn",
        `Capability '${c.id}' does not declare search intents`, { subject: c.id }));
      continue;
    }
    try {
      const intents = c.searchIntents() ?? [];
      if (!intents.length) {
        findings.push(finding("search.capability.empty", "search", "warn",
          `Capability '${c.id}' declares searchIntents() but returned none`, { subject: c.id }));
      }
    } catch (err) {
      findings.push(finding("search.capability.error", "search", "error",
        `Capability '${c.id}' searchIntents() threw`, {
          subject: c.id, details: { error: (err as Error).message },
        }));
    }
  }

  const journeys = journeyLibrary?.list?.() ?? [];
  for (const j of journeys) {
    if (!j.tags?.length && !j.goal) {
      findings.push(finding("search.journey.uncategorized", "search", "warn",
        `Journey '${j.id}' has no tags or goal; not discoverable via search`, { subject: j.id }));
    }
  }

  const concepts = conceptRegistry?.list?.() ?? [];
  for (const c of concepts) {
    if (!c.aliases?.length && !c.keywords?.length) {
      findings.push(finding("search.concept.thin", "search", "info",
        `Concept '${c.id}' has neither aliases nor keywords; search recall reduced`,
        { subject: c.id }));
    }
  }

  return buildResult({
    id: "dpqt.search.coverage",
    name: "Search coverage",
    category: "search",
    findings,
    startedAt,
    metadata: {
      capabilities: caps.length,
      journeys: journeys.length,
      concepts: concepts.length,
    },
  });
}
