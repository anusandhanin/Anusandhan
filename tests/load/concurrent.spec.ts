import { assert } from "../utils/assert";
import { defineSuite } from "../utils/harness";
import { createMockWorkflowEngine } from "../mocks/workflow";

export const concurrentLoadSuite = defineSuite("load:concurrent-workflows", (t) => {
  t.test("1000 concurrent workflow starts succeed", async () => {
    const engine = createMockWorkflowEngine();
    const results = await Promise.all(
      Array.from({ length: 1000 }, (_, i) =>
        engine.start({ name: `wf-${i}` }),
      ),
    );
    assert.equal(results.length, 1000);
    assert.equal(new Set(results.map((r) => r.id)).size, 1000);
  });
});
