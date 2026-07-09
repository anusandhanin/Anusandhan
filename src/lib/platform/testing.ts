/**
 * Testing harness contracts — hooks used by CI to drive unit / integration /
 * chaos tests without pulling in a runtime test framework.
 */
export type TestKind =
  | "unit"
  | "integration"
  | "e2e"
  | "workflow"
  | "knowledge_graph"
  | "evaluation"
  | "provider_contract"
  | "performance"
  | "load"
  | "stress"
  | "chaos"
  | "regression"
  | "golden";

export type TestCase = {
  id: string;
  kind: TestKind;
  name: string;
  run: () => Promise<void> | void;
  timeout_ms?: number;
};

export type TestResult = {
  id: string;
  kind: TestKind;
  ok: boolean;
  duration_ms: number;
  error?: string;
};

const registry = new Map<string, TestCase>();

export function registerTest(tc: TestCase) {
  registry.set(tc.id, tc);
}

export function listTests(kind?: TestKind): TestCase[] {
  return [...registry.values()].filter((t) => !kind || t.kind === kind);
}

export async function runTests(kind?: TestKind): Promise<TestResult[]> {
  const results: TestResult[] = [];
  for (const t of listTests(kind)) {
    const start = Date.now();
    try {
      await Promise.resolve(t.run());
      results.push({ id: t.id, kind: t.kind, ok: true, duration_ms: Date.now() - start });
    } catch (e) {
      results.push({
        id: t.id,
        kind: t.kind,
        ok: false,
        duration_ms: Date.now() - start,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }
  return results;
}

/** Chaos hook: inject synthetic failures behind a probability. */
export function chaos(prob: number, err: () => Error = () => new Error("chaos injected")) {
  if (Math.random() < prob) throw err();
}
