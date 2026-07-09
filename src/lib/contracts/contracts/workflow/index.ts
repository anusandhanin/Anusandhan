import type { ContractDefinition } from "../../types";

export const workflowEngineContractV1: ContractDefinition = {
  name: "workflow-engine",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "Workflow Engine execution interface.",
  schema: {
    methods: [
      {
        name: "start",
        parameters: [{ name: "definition", type: "WorkflowDefinition", required: true }],
        returnType: "Promise<WorkflowExecution>",
      },
      {
        name: "resume",
        parameters: [{ name: "executionId", type: "string", required: true }],
        returnType: "Promise<WorkflowExecution>",
      },
      {
        name: "cancel",
        parameters: [{ name: "executionId", type: "string", required: true }],
        returnType: "Promise<void>",
      },
    ],
  },
};

export const workflowPipelineContractV1: ContractDefinition = {
  name: "workflow-pipeline",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "Workflow Pipeline configuration contract.",
  schema: {
    methods: [
      {
        name: "plan",
        parameters: [{ name: "config", type: "PipelineConfig", required: true }],
        returnType: "PipelinePlan",
      },
      {
        name: "execute",
        parameters: [{ name: "plan", type: "PipelinePlan", required: true }],
        returnType: "Promise<PipelineResult>",
      },
    ],
  },
};
