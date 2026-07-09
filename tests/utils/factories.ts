import { FakeClock, IdSequencer, SeededRandom } from "./deterministic";

export interface TestContext {
  clock: FakeClock;
  ids: IdSequencer;
  rng: SeededRandom;
  correlationId: string;
}

export function createTestContext(seed = 1): TestContext {
  return {
    clock: new FakeClock(0),
    ids: new IdSequencer(),
    rng: new SeededRandom(seed),
    correlationId: `corr_${seed}`,
  };
}

export const factories = {
  user(overrides: Partial<{ id: string; email: string; role: string }> = {}) {
    return {
      id: overrides.id ?? "user_1",
      email: overrides.email ?? "user@example.com",
      role: overrides.role ?? "student",
    };
  },
  kgNode(overrides: Partial<{ id: string; label: string; type: string }> = {}) {
    return {
      id: overrides.id ?? "node_1",
      label: overrides.label ?? "Concept",
      type: overrides.type ?? "concept",
      version: 1,
    };
  },
  kgEdge(overrides: Partial<{ from: string; to: string; kind: string }> = {}) {
    return {
      from: overrides.from ?? "node_1",
      to: overrides.to ?? "node_2",
      kind: overrides.kind ?? "relates_to",
    };
  },
  workflow(overrides: Partial<{ id: string; name: string }> = {}) {
    return {
      id: overrides.id ?? "wf_1",
      name: overrides.name ?? "test.workflow",
      stages: [],
    };
  },
  evaluationArtifact(overrides: Partial<{ kind: string; content: string }> = {}) {
    return {
      kind: overrides.kind ?? "note",
      content: overrides.content ?? "sample",
      metadata: {},
    };
  },
};
