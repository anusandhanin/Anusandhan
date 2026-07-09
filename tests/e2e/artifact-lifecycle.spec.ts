import { assert } from "../utils/assert";
import { defineSuite } from "../utils/harness";
import { createMockAIProvider } from "../mocks/ai-provider";
import { createMockEvaluationProvider } from "../mocks/evaluation";
import { createMockKnowledgeGraph } from "../mocks/knowledge-graph";
import { createMockWorkflowEngine } from "../mocks/workflow";
import { factories } from "../utils/factories";

/**
 * Simulates the full artifact lifecycle end-to-end using deterministic
 * mocks: AI generation → evaluation → KG persistence → workflow completion.
 */
export const artifactLifecycleSuite = defineSuite("e2e:artifact-lifecycle", (t) => {
  t.test("generate → evaluate → persist → complete", async () => {
    const ai = createMockAIProvider({ "summarize:doc-1": "concise summary" });
    const kg = createMockKnowledgeGraph();
    const evaluator = createMockEvaluationProvider([
      { decision: "approved", score: 0.95, reasons: ["schema-ok"] },
    ]);
    const engine = createMockWorkflowEngine();

    const exec = await engine.start({ name: "generate.notes" });
    const completion = await ai.complete("summarize:doc-1");
    const verdict = await evaluator.evaluate();
    if (verdict.decision === "approved") {
      kg.upsertNode(
        factories.kgNode({ id: "note-1", label: completion.text, type: "note" }),
      );
    }
    const done = await engine.resume(exec.id);

    assert.equal(completion.text, "concise summary");
    assert.equal(verdict.decision, "approved");
    assert.equal(kg.snapshot().nodes.length, 1);
    assert.equal(done.status, "completed");
  });
});
