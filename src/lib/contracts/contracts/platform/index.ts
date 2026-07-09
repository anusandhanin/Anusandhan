import type { ContractDefinition } from "../../types";

export const platformContractV1: ContractDefinition = {
  name: "platform",
  version: "1.0.0",
  status: "active",
  releasedAt: "2026-01-01T00:00:00.000Z",
  description: "Platform reliability module contract.",
  schema: {
    methods: [
      {
        name: "health",
        parameters: [],
        returnType: "Promise<HealthReport>",
      },
      {
        name: "metrics",
        parameters: [],
        returnType: "Promise<MetricsSnapshot>",
      },
      {
        name: "configuration",
        parameters: [],
        returnType: "PlatformConfiguration",
      },
      {
        name: "version",
        parameters: [],
        returnType: "SemVer",
      },
      {
        name: "capabilities",
        parameters: [],
        returnType: "PlatformCapabilities",
      },
    ],
  },
};
