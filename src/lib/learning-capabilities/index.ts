/**
 * Learning Capability Registry — public surface.
 *
 * The Learning Operating System's central nervous system. Every learning
 * feature (Notes, Quiz, Flashcards, Mock Tests, PYQs, Reader, Revision,
 * Planner, Raman, ...) plugs in through this module. Consumers never
 * import features directly.
 *
 * Additive & backward compatible: existing feature-specific contracts
 * (MockLaunchPayload, etc.) keep working via adapters.
 */

export * from "./intents";
export * from "./context";
export * from "./launch-contract";
export * from "./lifecycle";
export * from "./capability";
export * from "./events";
export * from "./registry";
export * from "./orchestrator";
export * from "./personalization";
export * from "./graph";
export * from "./search";

// Side-effect import: register built-in capability adapters.
export { bootstrapLearningCapabilityRegistry } from "./adapters";
import "./adapters";
