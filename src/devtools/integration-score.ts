/**
 * Integration score — grades each capability across ten dimensions.
 * Purely diagnostic; does not affect runtime.
 */

import {
  learningCapabilityRegistry,
  type LearningCapability,
} from "@/lib/learning-capabilities";
import { journeyLibrary } from "@/lib/learning-journeys";
import type {
  IntegrationScore,
  IntegrationScoreBreakdown,
} from "./types";
import { clamp } from "./util";

function bool(v: unknown): 0 | 1 {
  return v ? 1 : 0;
}

export function scoreCapability(cap: LearningCapability): IntegrationScore {
  const journeys = journeyLibrary?.list?.() ?? [];
  const inAnyJourney = journeys.some((j) => j.steps?.some((s) => s.capability === cap.id));

  const breakdown: IntegrationScoreBreakdown = {
    registry: 1,                                          // present in registry
    knowledge: bool(cap.dependencies?.length || cap.exitActions?.length),
    analytics: bool(cap.analytics),
    events: bool(cap.learningEvents),
    search: bool(cap.searchIntents),
    planner: bool(cap.entryPoints?.includes("planner")),
    journeys: bool(inAnyJourney),
    recommendations: bool(cap.recommend),
    documentation: bool(cap.description && cap.description.length > 12),
    developerExperience: bool(cap.icon && cap.workspace && cap.supportedIntents?.length),
  };
  const values = Object.values(breakdown);
  const overall = clamp(values.reduce((a, b) => a + b, 0) / values.length);
  const missing: string[] = [];
  const strengths: string[] = [];
  for (const [k, v] of Object.entries(breakdown)) (v ? strengths : missing).push(k);
  return { capability: cap.id, overall, breakdown, missing, strengths };
}

export function scoreAllCapabilities(): IntegrationScore[] {
  return learningCapabilityRegistry.list().map(scoreCapability);
}
