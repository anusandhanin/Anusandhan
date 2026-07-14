/**
 * Adapter bootstrap — registers existing capabilities into the LCR.
 *
 * Additive: importing this module has no visible UI side-effects. It
 * just makes each capability discoverable via the registry so any
 * registry-driven consumer (Home, Classroom, Exam Hub, Planner, Raman,
 * Search) can surface them without knowing their internals.
 *
 * Add new adapters by importing + calling their register function here.
 */

import { registerMockTestsCapability } from "./mock-tests";

let bootstrapped = false;

export function bootstrapLearningCapabilityRegistry(): void {
  if (bootstrapped) return;
  bootstrapped = true;
  registerMockTestsCapability();
  // Future adapters: notes, quiz, flashcards, pyqs, reader, revision,
  // study-planner, mistake-book, raman-tutor, ... register here.
}

// Auto-bootstrap on import so consumers just `import "@/lib/learning-capabilities"`.
bootstrapLearningCapabilityRegistry();
