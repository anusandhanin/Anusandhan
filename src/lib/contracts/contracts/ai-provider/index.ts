import type { ContractDefinition } from "../../types";

export const aiProviderContractV1: ContractDefinition = {
  name: "ai-provider",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "AI Provider abstraction for chat, embedding, and generation.",
  schema: {
    capabilities: ["chat", "embedding", "generation"],
    methods: [
      {
        name: "complete",
        parameters: [
          { name: "prompt", type: "string", required: true },
          { name: "options", type: "AIOptions", required: false },
        ],
        returnType: "Promise<AICompletion>",
      },
      {
        name: "embed",
        parameters: [{ name: "input", type: "string | string[]", required: true }],
        returnType: "Promise<number[][]>",
      },
    ],
  },
};
