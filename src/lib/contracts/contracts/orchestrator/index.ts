import type { ContractDefinition } from "../../types";

export const aiOrchestratorContractV1: ContractDefinition = {
  name: "ai-orchestrator",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "AI Orchestrator canonical entry point.",
  schema: {
    methods: [
      {
        name: "orchestrateArtifact",
        parameters: [{ name: "request", type: "OrchestrationRequest", required: true }],
        returnType: "Promise<OrchestrationResult>",
      },
    ],
  },
};

export const evaluationOrchestratorContractV1: ContractDefinition = {
  name: "evaluation-orchestrator",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "Evaluation Orchestrator enforcement layer.",
  schema: {
    methods: [
      {
        name: "runEvaluationPipeline",
        parameters: [{ name: "artifact", type: "EvaluationArtifact", required: true }],
        returnType: "Promise<OrchestrationResult>",
      },
    ],
  },
};

export const workerRegistryContractV1: ContractDefinition = {
  name: "worker-registry",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "Worker registry for background agents.",
  schema: {
    methods: [
      {
        name: "register",
        parameters: [{ name: "worker", type: "WorkerDescriptor", required: true }],
        returnType: "void",
      },
      {
        name: "list",
        parameters: [],
        returnType: "WorkerDescriptor[]",
      },
    ],
  },
};

export const dashboardApiContractV1: ContractDefinition = {
  name: "dashboard-api",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "Workforce dashboard read model.",
  schema: {
    methods: [
      {
        name: "summary",
        parameters: [],
        returnType: "Promise<DashboardSummary>",
      },
      {
        name: "listRuns",
        parameters: [{ name: "filter", type: "RunFilter", required: false }],
        returnType: "Promise<RunSummary[]>",
      },
    ],
  },
};
