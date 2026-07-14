/**
 * Architecture report — a structured, developer-only snapshot of the
 * Learning OS as currently registered.
 */

import { learningCapabilityRegistry } from "@/lib/learning-capabilities";
import { journeyLibrary } from "@/lib/learning-journeys";
import { conceptRegistry } from "@/lib/learning-knowledge";
import type {
  ArchitectureReport,
  DependencyEdge,
  DependencyGraph,
} from "./types";
import { iso } from "./util";
import { scoreAllCapabilities } from "./integration-score";

const KNOWN_EVENTS = [
  "capability.registered",
  "capability.launched",
  "capability.resumed",
  "capability.completed",
  "capability.abandoned",
  "journey.generated",
  "journey.started",
  "journey.step.completed",
  "journey.completed",
  "concept.state.updated",
  "recommendation.emitted",
  "persona.updated",
];

function buildGraph(): DependencyGraph {
  const nodes: DependencyGraph["nodes"] = [];
  const edges: DependencyEdge[] = [];
  const caps = learningCapabilityRegistry.list();
  const journeys = journeyLibrary?.list?.() ?? [];
  const concepts = conceptRegistry?.list?.() ?? [];

  for (const c of caps) nodes.push({ id: c.id, kind: "capability" });
  for (const j of journeys) nodes.push({ id: j.id, kind: "journey" });
  for (const c of concepts) nodes.push({ id: c.id, kind: "concept" });

  for (const c of caps) {
    for (const dep of c.dependencies ?? []) {
      edges.push({ from: c.id, to: dep, kind: "capability→capability" });
    }
  }
  for (const j of journeys) {
    for (const s of j.steps ?? []) {
      if (s.capability) edges.push({ from: j.id, to: s.capability, kind: "journey→capability" });
    }
  }
  for (const c of concepts) {
    for (const p of c.prerequisites ?? []) {
      edges.push({ from: c.id, to: p, kind: "concept→concept" });
    }
  }
  return { nodes, edges };
}

export function generateArchitectureReport(): ArchitectureReport {
  const caps = learningCapabilityRegistry.list();
  const enabled = learningCapabilityRegistry.listEnabled?.() ?? caps;
  const byWorkspace: Record<string, number> = {};
  for (const c of caps) byWorkspace[c.workspace] = (byWorkspace[c.workspace] ?? 0) + 1;

  const journeys = journeyLibrary?.list?.() ?? [];
  const goals: Record<string, number> = {};
  for (const j of journeys) goals[j.goal] = (goals[j.goal] ?? 0) + 1;

  const concepts = conceptRegistry?.list?.() ?? [];
  const withPrereqs = concepts.filter((c) => (c.prerequisites?.length ?? 0) > 0).length;
  const referenced = new Set<string>();
  for (const c of concepts) for (const p of c.prerequisites ?? []) referenced.add(p);
  const orphaned = concepts.filter(
    (c) => (c.prerequisites?.length ?? 0) === 0 && !referenced.has(c.id),
  ).length;

  return {
    generatedAt: iso(),
    capabilities: {
      total: caps.length,
      enabled: enabled.length,
      byWorkspace,
      ids: caps.map((c) => c.id),
    },
    journeys: {
      total: journeys.length,
      ids: journeys.map((j) => j.id),
      goals,
    },
    concepts: {
      total: concepts.length,
      withPrereqs,
      orphaned,
      sample: concepts.slice(0, 20).map((c) => c.id),
    },
    events: { known: [...KNOWN_EVENTS] },
    integrationScores: scoreAllCapabilities(),
    dependencyGraph: buildGraph(),
  };
}
