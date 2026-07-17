/**
 * RC7 Experience Layer — public surface.
 *
 * Small, deterministic primitives that unify continuity, "next step"
 * decisions, and completion vocabulary across every learning workflow.
 * Additive to RC6; does not replace mission, mastery, or readiness.
 */
export {
  loadContinuity, recordContinuity, freshestEntry,
  type ContinuityEntry, type ContinuityKind, type ContinuitySnapshot,
} from "./continuity";

export {
  resolveNextStep,
  type NextStep, type NextStepInputs, type NextStepReason,
} from "./next-step";

export {
  completionCopy,
  type CompletionCopy, type CompletionKind,
} from "./completion";
