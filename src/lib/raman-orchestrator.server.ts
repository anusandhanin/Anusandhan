import {
  type OrchestratorEvent,
  type OrchestratorPlan,
  OrchestratorEventSchema,
} from "@/lib/schema/raman-orchestrator";
import { planForEvent } from "./raman-orchestrator/planner";
import { workerRegistry } from "./raman-orchestrator/registry";

/**
 * Server-only Raman Orchestrator engine.
 * Deterministic, side-effect-free planning surface.
 */
export function orchestrate(event: OrchestratorEvent): OrchestratorPlan {
  const parsed = OrchestratorEventSchema.parse(event);
  return planForEvent(parsed);
}

export function listRegisteredWorkers() {
  return workerRegistry.list();
}

export { workerRegistry };
