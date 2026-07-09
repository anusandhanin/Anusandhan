import type { ContractDefinition } from "../../types";

export const evaluationContractV1: ContractDefinition = {
  name: "evaluation",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "Evaluation Provider interface.",
  schema: {
    methods: [
      {
        name: "evaluate",
        parameters: [{ name: "artifact", type: "EvaluationArtifact", required: true }],
        returnType: "Promise<EvaluationResult>",
      },
      {
        name: "capabilities",
        parameters: [],
        returnType: "EvaluationCapabilities",
      },
    ],
  },
};
