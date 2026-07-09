import { assert } from "../utils/assert";
import { defineSuite } from "../utils/harness";
import { createMockPlatform } from "../mocks/platform";

export const observabilitySuite = defineSuite("observability:platform", (t) => {
  t.test("health and metrics endpoints respond", async () => {
    const p = createMockPlatform();
    const health = await p.health();
    const metrics = await p.metrics();
    assert.equal(health.status, "ok");
    assert.ok(metrics.counters);
  });
});
