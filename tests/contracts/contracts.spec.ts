import { assert } from "../utils/assert";
import { defineSuite } from "../utils/harness";
import {
  compareVersions,
  contractRegistry,
  detectBreakingChanges,
  getContract,
  latestVersion,
  listContracts,
  migrationRegistry,
  validateContract,
} from "@/lib/contracts";

export const contractRegistrySuite = defineSuite("contracts:registry", (t) => {
  t.test("every canonical contract is registered", () => {
    const expected = [
      "ai-provider",
      "knowledge-graph",
      "knowledge-graph-api",
      "evaluation",
      "workflow-engine",
      "workflow-pipeline",
      "event-bus",
      "workflow-events",
      "ai-orchestrator",
      "evaluation-orchestrator",
      "worker-registry",
      "dashboard-api",
      "platform",
    ];
    for (const name of expected) {
      assert.includes(listContracts() as string[], name);
    }
  });

  t.test("every contract validates cleanly", () => {
    for (const def of contractRegistry.all()) {
      const r = validateContract(def);
      assert.ok(r.valid, `invalid contract: ${def.name}@${def.version}`);
    }
  });

  t.test("latestVersion returns highest version", () => {
    assert.equal(latestVersion("platform"), "1.0.0");
  });
});

export const contractCompatibilitySuite = defineSuite("contracts:compat", (t) => {
  t.test("identical contracts report zero breaking changes", () => {
    const a = getContract("platform");
    const changes = detectBreakingChanges(a, a);
    assert.equal(changes.length, 0);
  });

  t.test("compareVersions orders correctly", () => {
    assert.ok(compareVersions("1.0.0", "1.0.1") < 0);
    assert.ok(compareVersions("2.0.0", "1.9.9") > 0);
    assert.equal(compareVersions("1.2.3", "1.2.3"), 0);
  });
});

export const migrationSuite = defineSuite("contracts:migration", (t) => {
  t.test("registered migrations chain forward and back", async () => {
    migrationRegistry.register("platform", {
      from: "1.0.0",
      to: "1.1.0",
      description: "add optional field",
      upgrade: (v: Record<string, unknown>) => ({ ...v, added: true }),
      downgrade: ({ added: _added, ...rest }: Record<string, unknown>) => rest,
    });
    const up = await migrationRegistry.upgrade("platform", "1.0.0", "1.1.0", { x: 1 });
    assert.deepEqual(up, { x: 1, added: true });
    const down = await migrationRegistry.downgrade("platform", "1.1.0", "1.0.0", up);
    assert.deepEqual(down, { x: 1 });
  });
});
