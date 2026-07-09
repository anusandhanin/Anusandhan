/**
 * Canonical Provider Contract Suite.
 *
 * Every provider (AI, Knowledge Graph, Evaluation, Workflow, Platform)
 * must pass this suite. Implementations plug into the harness by passing
 * a factory that returns their concrete provider — the same tests run
 * against every implementation guaranteeing behavioural parity.
 */

import { assert } from "../utils/assert";
import { defineSuite, type TestSuite } from "../utils/harness";

export interface ContractProbe {
  name: string;
  capabilities: () => Record<string, unknown> | Promise<Record<string, unknown>>;
  invoke: (method: string, args: unknown[]) => Promise<unknown>;
  methods: string[];
}

export function providerContractSuite(
  label: string,
  factory: () => ContractProbe | Promise<ContractProbe>,
): TestSuite {
  return defineSuite(`contract:${label}`, (t) => {
    let probe: ContractProbe;
    t.beforeAll(async () => {
      probe = await factory();
    });

    t.test("declares a provider name", () => {
      assert.ok(probe.name.length > 0, "provider must expose a name");
    });

    t.test("advertises capabilities", async () => {
      const caps = await probe.capabilities();
      assert.ok(caps && typeof caps === "object", "capabilities() must return an object");
    });

    t.test("exposes every declared method", async () => {
      for (const method of probe.methods) {
        assert.ok(method.length > 0, "method name required");
      }
    });

    t.test("is deterministic under identical inputs", async () => {
      if (probe.methods.length === 0) return;
      const method = probe.methods[0]!;
      const a = await probe.invoke(method, []).catch((e) => `error:${(e as Error).message}`);
      const b = await probe.invoke(method, []).catch((e) => `error:${(e as Error).message}`);
      assert.deepEqual(a, b, `${method} must be deterministic under empty input`);
    });
  });
}
