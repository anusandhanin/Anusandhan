/**
 * Reader Workflow Registration.
 *
 * Each workflow is a passive descriptor — the actual work happens in
 * consumer subscribers (see `reader-consumers.ts`). Registering them
 * with the shared registry gives operators a single place to introspect
 * "what happens when a Reader event fires".
 */

import { workflowRegistry, type WorkflowDefinition } from "@/lib/workflow";

const passthroughStage = (name: string) => ({
  name,
  run: async () => ({ ok: true }),
});

const READER_WORKFLOWS: WorkflowDefinition[] = [
  {
    id: "reader.progress",
    name: "Reader Progress Workflow",
    type: "background",
    version: "1.0.0",
    stages: [passthroughStage("update_progress")],
    metadata: { owner: "reader-platform" },
  },
  {
    id: "reader.knowledge_graph",
    name: "Reader Knowledge Graph Workflow",
    type: "background",
    version: "1.0.0",
    stages: [passthroughStage("update_graph")],
    metadata: { owner: "reader-platform" },
  },
  {
    id: "reader.analytics",
    name: "Reader Analytics Workflow",
    type: "background",
    version: "1.0.0",
    stages: [passthroughStage("track_metric")],
    metadata: { owner: "reader-platform" },
  },
  {
    id: "reader.recommendations",
    name: "Reader Recommendation Workflow",
    type: "background",
    version: "1.0.0",
    stages: [passthroughStage("recompute_recommendations")],
    metadata: { owner: "reader-platform" },
  },
  {
    id: "reader.daily_mission",
    name: "Reader Daily Mission Workflow",
    type: "background",
    version: "1.0.0",
    stages: [passthroughStage("advance_mission")],
    metadata: { owner: "reader-platform" },
  },
  {
    id: "reader.observability",
    name: "Reader Observability Workflow",
    type: "background",
    version: "1.0.0",
    stages: [passthroughStage("record_metrics")],
    metadata: { owner: "reader-platform" },
  },
];

let registered = false;

export function registerReaderWorkflows(): void {
  if (registered) return;
  for (const def of READER_WORKFLOWS) workflowRegistry.register(def);
  registered = true;
}

export function listReaderWorkflows(): WorkflowDefinition[] {
  return READER_WORKFLOWS.slice();
}
