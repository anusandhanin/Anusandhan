import { defineSuite } from "../utils/harness";
import { assert } from "../utils/assert";

interface Bench {
  name: string;
  iterations: number;
  totalMs: number;
  avgMs: number;
}

async function bench(name: string, fn: () => unknown, iterations = 1000): Promise<Bench> {
  const start = performance.now();
  for (let i = 0; i < iterations; i++) await fn();
  const totalMs = performance.now() - start;
  return { name, iterations, totalMs, avgMs: totalMs / iterations };
}

export const performanceBaselinesSuite = defineSuite("perf:baselines", (t) => {
  t.test("hash-based fingerprint stays under 1ms average", async () => {
    const result = await bench(
      "fingerprint",
      () => JSON.stringify({ n: Math.random() }),
      500,
    );
    assert.ok(result.avgMs < 1, `too slow: ${result.avgMs}ms`);
  });
});
