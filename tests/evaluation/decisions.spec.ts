import { assert } from "../utils/assert";
import { defineSuite } from "../utils/harness";
import { createMockEvaluationProvider } from "../mocks/evaluation";

export const evaluationDecisionSuite = defineSuite("evaluation:decisions", (t) => {
  t.test("follows the scripted decision sequence", async () => {
    const provider = createMockEvaluationProvider([
      { decision: "retry", score: 0.4, reasons: ["low-signal"] },
      { decision: "approved", score: 0.9, reasons: ["ok"] },
    ]);
    const first = await provider.evaluate();
    const second = await provider.evaluate();
    assert.equal(first.decision, "retry");
    assert.equal(second.decision, "approved");
  });
});
