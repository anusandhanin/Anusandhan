/**
 * Developer dashboard data shape. Rendered by an internal admin route.
 * Never surfaced to students.
 */

import type { IntegrationScore, ValidationReport } from "./types";
import { runValidation } from "./runner";
import { runQualityGates, type GateResult } from "./quality-gates";
import { scoreAllCapabilities } from "./integration-score";
import { generateArchitectureReport } from "./architecture-report";

export interface DeveloperDashboard {
  generatedAt: string;
  architectureHealthPct: number;
  validation: ValidationReport;
  gates: { ok: boolean; results: GateResult[] };
  integrationScores: IntegrationScore[];
  totals: {
    capabilities: number;
    journeys: number;
    concepts: number;
    events: number;
  };
  coverage: {
    capabilitiesWithAnalytics: number;
    capabilitiesWithSearch: number;
    capabilitiesWithRecommendations: number;
    capabilitiesInJourneys: number;
  };
}

export function buildDeveloperDashboard(): DeveloperDashboard {
  const validation = runValidation();
  const gates = runQualityGates();
  const scores = scoreAllCapabilities();
  const arch = generateArchitectureReport();

  const coverage = scores.reduce(
    (acc, s) => ({
      capabilitiesWithAnalytics: acc.capabilitiesWithAnalytics + s.breakdown.analytics,
      capabilitiesWithSearch: acc.capabilitiesWithSearch + s.breakdown.search,
      capabilitiesWithRecommendations: acc.capabilitiesWithRecommendations + s.breakdown.recommendations,
      capabilitiesInJourneys: acc.capabilitiesInJourneys + s.breakdown.journeys,
    }),
    {
      capabilitiesWithAnalytics: 0,
      capabilitiesWithSearch: 0,
      capabilitiesWithRecommendations: 0,
      capabilitiesInJourneys: 0,
    },
  );

  const gateWeight = gates.results.length ? gates.results.filter((r) => r.ok).length / gates.results.length : 1;
  const architectureHealthPct = Math.round((validation.overallScore * 0.6 + gateWeight * 0.4) * 100);

  return {
    generatedAt: new Date().toISOString(),
    architectureHealthPct,
    validation,
    gates,
    integrationScores: scores,
    totals: {
      capabilities: arch.capabilities.total,
      journeys: arch.journeys.total,
      concepts: arch.concepts.total,
      events: arch.events.known.length,
    },
    coverage,
  };
}
