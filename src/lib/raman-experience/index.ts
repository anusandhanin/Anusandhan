/**
 * Raman Experience Layer — public surface.
 *
 * Additive single AI interface. Every classroom / home / exam-hub
 * surface routes through `ramanAsk` — no product surface talks to a
 * specific agent. Reuses the AI Orchestrator, Evaluation Pipeline,
 * Knowledge Graph, Workflow Engine and Event Bus (via injection); never
 * replaces or duplicates them.
 */

export {
  RAMAN_EVENTS,
  publishRamanEvent,
  type RamanEventName,
} from "./experience-events";

export {
  buildExperienceContext,
  type ExperienceContext,
  type ExperienceSurface,
  type ExperiencePreferences,
  type DeviceKind,
} from "./experience-context";

export {
  listCapabilities,
  getCapability,
  registerCapability,
  type CapabilityId,
  type CapabilityDescriptor,
} from "./experience-capabilities";

export {
  detectIntent,
  configureIntentClassifier,
  type StudentIntent,
  type IntentSignal,
  type IntentClassifier,
} from "./experience-router";

export {
  planForIntent,
  reachableSteps,
  type ExperiencePlan,
  type PlanStep,
  type ExecutionMode,
} from "./experience-planner";

export {
  executePlan,
  configureCapabilityInvoker,
  type CapabilityInvoker,
  type CapabilityInvocation,
  type CapabilityOutput,
  type ExecutionResult,
} from "./experience-executor";

export {
  presentResponse,
  type RamanResponse,
} from "./experience-presenter";

export {
  actionsForIntent,
  type ExperienceAction,
  type ExperienceActionKind,
} from "./experience-actions";

export {
  proactiveRecommendations,
  type ProactiveRecommendation,
} from "./experience-recommendations";

export {
  loadMemory,
  updateMemory,
  rememberTopic,
  configureRamanMemoryAdapter,
  _resetRamanMemoryForTests,
  type RamanMemory,
} from "./experience-memory";

export {
  recordTurn,
  listTurns,
  recentConversation,
  _resetExperienceHistoryForTests,
  type ExperienceTurn,
} from "./experience-history";

export {
  ramanAsk,
  ramanRecommend,
  type RamanAskInput,
  type RamanAskResult,
} from "./experience-layer";

export {
  ramanDo,
  type RamanDoInput,
  type RamanDoResult,
} from "./experience-do";
