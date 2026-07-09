import type { ContractDefinition } from "../../types";

export const knowledgeGraphContractV1: ContractDefinition = {
  name: "knowledge-graph",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "Knowledge Graph provider interface.",
  schema: {
    methods: [
      {
        name: "upsertNode",
        parameters: [{ name: "node", type: "KGNode", required: true }],
        returnType: "Promise<KGNode>",
      },
      {
        name: "upsertEdge",
        parameters: [{ name: "edge", type: "KGEdge", required: true }],
        returnType: "Promise<KGEdge>",
      },
      {
        name: "query",
        parameters: [{ name: "query", type: "KGQuery", required: true }],
        returnType: "Promise<KGResult>",
      },
    ],
  },
};

export const knowledgeGraphApiContractV1: ContractDefinition = {
  name: "knowledge-graph-api",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "Public Knowledge Graph HTTP/API surface.",
  schema: {
    methods: [
      {
        name: "ingest",
        parameters: [{ name: "payload", type: "KGIngestRequest", required: true }],
        returnType: "Promise<KGIngestResponse>",
      },
      {
        name: "read",
        parameters: [{ name: "query", type: "KGQuery", required: true }],
        returnType: "Promise<KGResult>",
      },
    ],
  },
};
