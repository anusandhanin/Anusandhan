import { assert } from "../utils/assert";
import { defineSuite } from "../utils/harness";
import { createMockWorkflowEngine } from "../mocks/workflow";

export const workflowReplaySuite = defineSuite("workflow:replay", (t) => {
  t.test("start → resume → completed is reproducible", async () => {
    const engine = createMockWorkflowEngine();
    const started = await engine.start({ name: "notes.generate" });
    const resumed = await engine.resume(started.id);
    assert.equal(resumed.status, "completed");
  });

  t.test("cancel transitions to cancelled", async () => {
    const engine = createMockWorkflowEngine();
    const started = await engine.start({ name: "mock.generate" });
    await engine.cancel(started.id);
    assert.equal(engine.snapshot()[started.id]!.status, "cancelled");
  });
});
