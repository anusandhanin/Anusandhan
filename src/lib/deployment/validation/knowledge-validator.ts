import type { Probe } from "../types";
import { runProbes } from "./runner";

export interface KnowledgeStatus {
  schemaIntact: boolean;
  nodeCount: number;
  edgeCount: number;
  embeddingsFresh: boolean;
  missingReferences: number;
  brokenRelationships: number;
  searchOk: boolean;
}

export function knowledgeProbes(s: KnowledgeStatus): Probe[] {
  return [
    { id: "kg.schema", name: "Schema", run: () => ({ id: "kg.schema", name: "Schema", status: s.schemaIntact ? "pass" : "fail", durationMs: 0 }) },
    { id: "kg.nodes", name: "Nodes", run: () => ({ id: "kg.nodes", name: "Nodes", status: s.nodeCount > 0 ? "pass" : "warn", durationMs: 0, details: { nodeCount: s.nodeCount } }) },
    { id: "kg.edges", name: "Edges", run: () => ({ id: "kg.edges", name: "Edges", status: s.edgeCount > 0 ? "pass" : "warn", durationMs: 0, details: { edgeCount: s.edgeCount } }) },
    { id: "kg.embeddings", name: "Embeddings", run: () => ({ id: "kg.embeddings", name: "Embeddings", status: s.embeddingsFresh ? "pass" : "warn", durationMs: 0 }) },
    { id: "kg.refs", name: "Missing references", run: () => ({ id: "kg.refs", name: "Missing references", status: s.missingReferences === 0 ? "pass" : "fail", durationMs: 0 }) },
    { id: "kg.rel", name: "Broken relationships", run: () => ({ id: "kg.rel", name: "Broken relationships", status: s.brokenRelationships === 0 ? "pass" : "fail", durationMs: 0 }) },
    { id: "kg.search", name: "Search", run: () => ({ id: "kg.search", name: "Search", status: s.searchOk ? "pass" : "fail", durationMs: 0 }) },
  ];
}
export const validateKnowledge = (s: KnowledgeStatus) => runProbes("knowledge", knowledgeProbes(s));
