import { assert } from "../utils/assert";
import { defineSuite } from "../utils/harness";

/**
 * Chaos injection utilities — wrap any async function to fail deterministically
 * at a scripted attempt so retry/compensation logic can be verified.
 */
export function withInjectedFailures<T>(
  fn: (attempt: number) => Promise<T>,
  failures: number,
): () => Promise<T> {
  let attempt = 0;
  return async () => {
    attempt += 1;
    if (attempt <= failures) throw new Error(`injected-failure:${attempt}`);
    return fn(attempt);
  };
}

export const chaosRecoverySuite = defineSuite("chaos:recovery", (t) => {
  t.test("recovers after two injected failures", async () => {
    const flaky = withInjectedFailures(async () => "ok", 2);
    let value = "";
    for (let i = 0; i < 3; i++) {
      try {
        value = await flaky();
        break;
      } catch {
        continue;
      }
    }
    assert.equal(value, "ok");
  });
});
