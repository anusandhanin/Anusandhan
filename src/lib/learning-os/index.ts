/**
 * Learning OS Runtime — Phase 1 public surface.
 *
 * Consumers should import from this barrel:
 *
 *   import { runtime, sessions, artifacts, graph } from "@/lib/learning-os";
 *   import { discover } from "@/lib/learning-os";
 *   import { nextBestActions } from "@/lib/learning-os";
 *   import { search } from "@/lib/learning-os";
 *   import { navigation } from "@/lib/learning-os";
 *   import { ramanBuildPlan, ramanExecute } from "@/lib/learning-os";
 *   import { startWorkflow, registerWorkflow } from "@/lib/learning-os";
 *
 * The runtime is dormant until Phase 2 adapters register capabilities.
 * No route, component, or feature currently depends on it — the
 * running app is untouched.
 */

export * from "./types";
export { runtime } from "./runtime";
export { sessions } from "./session";
export { artifacts, registerArtifactSink } from "./artifact";
export { graph } from "./graph";
export { discover, type DiscoveryFeed } from "./discovery";
export { nextBestActions, type NextBestAction } from "./recommendation";
export { navigation, type NavigationEntry } from "./navigation";
export { search, type SearchResult, type SearchResultKind } from "./search";
export {
  ramanBuildPlan,
  ramanExecute,
  ramanResumable,
  type RamanIntent,
  type RamanPlan,
  type RamanPlanStep,
  type RamanExecution,
} from "./raman";
export {
  registerWorkflow,
  getWorkflow,
  startWorkflow,
  advanceWorkflow,
  getWorkflowRun,
  type WorkflowRun,
} from "./workflow";
export {
  emit,
  drainTelemetry,
  peekTelemetry,
  registerTelemetrySink,
} from "./telemetry";
export { listResumeCards, resume, type ResumeCard } from "./resume";
