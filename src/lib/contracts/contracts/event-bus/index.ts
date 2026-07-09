import type { ContractDefinition } from "../../types";

export const eventBusContractV1: ContractDefinition = {
  name: "event-bus",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "Event Bus publish/subscribe interface.",
  schema: {
    methods: [
      {
        name: "publish",
        parameters: [{ name: "event", type: "PlatformEvent", required: true }],
        returnType: "Promise<void>",
      },
      {
        name: "subscribe",
        parameters: [
          { name: "topic", type: "string", required: true },
          { name: "handler", type: "EventHandler", required: true },
        ],
        returnType: "Unsubscribe",
      },
    ],
  },
};

export const workflowEventsContractV1: ContractDefinition = {
  name: "workflow-events",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "Canonical workflow event envelope.",
  schema: {
    methods: [
      {
        name: "emit",
        parameters: [{ name: "event", type: "WorkflowEvent", required: true }],
        returnType: "Promise<void>",
      },
    ],
    events: [
      { name: "workflow.started", type: "WorkflowStartedEvent", required: true },
      { name: "workflow.completed", type: "WorkflowCompletedEvent", required: true },
      { name: "workflow.failed", type: "WorkflowFailedEvent", required: true },
      { name: "stage.completed", type: "StageCompletedEvent", required: true },
    ],
  },
};
