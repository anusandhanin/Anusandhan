import type { StageDefinition, WorkflowDefinition, WorkflowPlan } from "./types";

export function planWorkflow(def: WorkflowDefinition): WorkflowPlan {
  const stages = def.stages.map((s) => ({
    name: s.name,
    depends_on: s.depends_on ?? [],
    parallel_group: s.parallel_group,
  }));

  // Group stages topologically into parallel layers.
  const remaining = new Map(def.stages.map((s) => [s.name, s.depends_on ?? []]));
  const done = new Set<string>();
  const layers: string[][] = [];
  let guard = def.stages.length + 1;
  while (remaining.size > 0 && guard-- > 0) {
    const layer: string[] = [];
    for (const [name, deps] of remaining) {
      if (deps.every((d) => done.has(d))) layer.push(name);
    }
    if (layer.length === 0) break; // cycle or missing dep
    for (const n of layer) {
      remaining.delete(n);
      done.add(n);
    }
    layers.push(layer);
  }

  return {
    workflow_id: def.id,
    version: def.version,
    type: def.type,
    stages,
    parallel_groups: layers,
  };
}

export function validatePipeline(def: WorkflowDefinition): string[] {
  const errors: string[] = [];
  const names = new Set(def.stages.map((s) => s.name));
  for (const s of def.stages) {
    for (const d of s.depends_on ?? []) {
      if (!names.has(d)) errors.push(`Stage "${s.name}" depends on unknown "${d}"`);
    }
  }
  return errors;
}

export function getStage(def: WorkflowDefinition, name: string): StageDefinition | undefined {
  return def.stages.find((s) => s.name === name);
}
