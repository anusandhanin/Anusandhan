import { assert } from "../utils/assert";
import { defineSuite } from "../utils/harness";
import { createMockKnowledgeGraph } from "../mocks/knowledge-graph";
import { factories } from "../utils/factories";

export const knowledgeGraphIntegritySuite = defineSuite("kg:integrity", (t) => {
  let kg = createMockKnowledgeGraph();
  t.beforeEach(() => {
    kg = createMockKnowledgeGraph();
  });

  t.test("upsertNode bumps version and prevents duplicate concepts", () => {
    const a = kg.upsertNode(factories.kgNode({ id: "n1" }));
    const b = kg.upsertNode(factories.kgNode({ id: "n1", label: "Updated" }));
    assert.equal(a.version, 1);
    assert.equal(b.version, 2);
    assert.equal(kg.snapshot().nodes.length, 1);
  });

  t.test("traversal returns only outgoing edges from a node", () => {
    kg.upsertNode(factories.kgNode({ id: "n1" }));
    kg.upsertNode(factories.kgNode({ id: "n2" }));
    kg.upsertEdge(factories.kgEdge({ from: "n1", to: "n2" }));
    kg.upsertEdge(factories.kgEdge({ from: "n2", to: "n1" }));
    const r = kg.query({ from: "n1" });
    assert.equal(r.edges.length, 1);
  });
});
