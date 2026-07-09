/**
 * Raman Platform Contract Freeze & Versioning System
 * ---------------------------------------------------
 * Fully additive layer. Existing APIs continue to function unchanged.
 * See ./README.md for the public specification.
 */

export * from "./types";
export * from "./errors";
export * from "./version";
export * from "./compatibility";
export * from "./validator";
export * from "./deprecation";
export {
  ContractRegistry,
  contractRegistry,
  registerContract,
  getContract,
  listContracts,
  latestVersion,
  supportedVersions,
  deprecatedVersions,
} from "./registry";
export { MigrationRegistry, migrationRegistry } from "./migration";

import { registerContract } from "./registry";
import { aiProviderContractV1 } from "./contracts/ai-provider";
import {
  knowledgeGraphApiContractV1,
  knowledgeGraphContractV1,
} from "./contracts/knowledge-graph";
import { evaluationContractV1 } from "./contracts/evaluation";
import {
  workflowEngineContractV1,
  workflowPipelineContractV1,
} from "./contracts/workflow";
import {
  eventBusContractV1,
  workflowEventsContractV1,
} from "./contracts/event-bus";
import {
  aiOrchestratorContractV1,
  dashboardApiContractV1,
  evaluationOrchestratorContractV1,
  workerRegistryContractV1,
} from "./contracts/orchestrator";
import { platformContractV1 } from "./contracts/platform";

let bootstrapped = false;

/**
 * Register the canonical v1.0.0 contracts for every platform surface.
 * Idempotent — safe to call multiple times.
 */
export function bootstrapPlatformContracts(): void {
  if (bootstrapped) return;
  bootstrapped = true;
  for (const definition of [
    aiProviderContractV1,
    knowledgeGraphContractV1,
    knowledgeGraphApiContractV1,
    evaluationContractV1,
    workflowEngineContractV1,
    workflowPipelineContractV1,
    eventBusContractV1,
    workflowEventsContractV1,
    aiOrchestratorContractV1,
    evaluationOrchestratorContractV1,
    workerRegistryContractV1,
    dashboardApiContractV1,
    platformContractV1,
  ]) {
    registerContract(definition);
  }
}

// Auto-bootstrap on import so contracts are always available.
bootstrapPlatformContracts();

import { contractRegistry } from "./registry";
import { migrationRegistry } from "./migration";
import { compareContracts, detectBreakingChanges } from "./compatibility";
import { validateContract, validateImplementation } from "./validator";

export const contracts = {
  version: () => "1.0.0" as const,
  registry: () => contractRegistry,
  migration: () => migrationRegistry,
  compatibility: () => ({ compareContracts, detectBreakingChanges }),
  validation: () => ({ validateContract, validateImplementation }),
};
