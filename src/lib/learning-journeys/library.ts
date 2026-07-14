/**
 * Journey Library — reusable journey templates. Built once and consumed
 * by the generator. Additive to LIE compositions: the library augments
 * them with entry conditions, adaptive rules and payload defaults.
 */

import type { JourneyDefinition, JourneyStep } from "./types";

function step(id: string, s: Omit<JourneyStep, "id" | "payload"> & { payload?: JourneyStep["payload"] }): JourneyStep {
  return {
    id,
    ...s,
    payload: s.payload ?? { capability: s.capability, intent: s.intent, source: "recommendation" as const },
  };
}

class JourneyLibrary {
  private byId = new Map<string, JourneyDefinition>();

  register(def: JourneyDefinition): void { this.byId.set(def.id, def); }
  get(id: string): JourneyDefinition | undefined { return this.byId.get(id); }
  list(): JourneyDefinition[] { return Array.from(this.byId.values()); }

  matching(pred: (d: JourneyDefinition) => boolean): JourneyDefinition[] {
    return this.list().filter(pred);
  }
}

export const journeyLibrary = new JourneyLibrary();

// Quick Revision — 10-15 min
journeyLibrary.register({
  id: "j.quick-revision",
  title: "Quick Revision",
  description: "Refresh recent material in a short window.",
  goal: "quick-revision",
  estimatedMinutes: [10, 20],
  difficulty: "easy",
  energy: "low",
  tags: ["revision", "warmup"],
  entry: { minMinutesAvailable: 8, maxMinutesAvailable: 30 },
  completion: { minCompletedSteps: 2 },
  learningOutcomes: ["Retention refresh", "Confidence bump"],
  recommendationPriority: 0.6,
  steps: [
    step("s1", { capability: "reader",     intent: "revise",   estimatedMinutes: 5,  title: "Skim key sections" }),
    step("s2", { capability: "flashcards", intent: "memorize", estimatedMinutes: 5,  title: "Recall drill" }),
    step("s3", { capability: "quiz",       intent: "practice", estimatedMinutes: 8,  title: "Verify",
      adaptive: { skipIfFatigued: true },
    }),
  ],
});

// Deep Study — 60-90 min
journeyLibrary.register({
  id: "j.deep-study",
  title: "Deep Study",
  description: "Learn, work it out, apply, test, revise.",
  goal: "deep-study",
  estimatedMinutes: [55, 100],
  difficulty: "medium",
  energy: "high",
  tags: ["mastery"],
  entry: { minMinutesAvailable: 45 },
  completion: { minCompletedSteps: 4 },
  learningOutcomes: ["Concept understanding", "Applied practice", "Retention"],
  recommendationPriority: 0.55,
  steps: [
    step("s1", { capability: "reader",     intent: "learn",       estimatedMinutes: 15, title: "Learn the concept" }),
    step("s2", { capability: "notes",      intent: "understand",  estimatedMinutes: 10, title: "Take structured notes", optional: true }),
    step("s3", { capability: "whiteboard", intent: "understand",  estimatedMinutes: 10, title: "Work it out visually", optional: true }),
    step("s4", { capability: "quiz",       intent: "practice",    estimatedMinutes: 15, title: "Apply it" }),
    step("s5", { capability: "mock-tests", intent: "assessment",  estimatedMinutes: 30, title: "Test under pressure",
      adaptive: { skipIfFatigued: true },
    }),
  ],
});

// Exam Sprint — 45-60 min
journeyLibrary.register({
  id: "j.exam-sprint",
  title: "Exam Sprint",
  description: "Full-cycle sprint when the exam is close.",
  goal: "exam-sprint",
  estimatedMinutes: [45, 90],
  difficulty: "hard",
  energy: "high",
  tags: ["sprint", "assessment"],
  entry: { minMinutesAvailable: 35, requiresExamPressure: "approaching" },
  completion: { minCompletedSteps: 3 },
  learningOutcomes: ["Exam readiness", "Pattern recognition"],
  recommendationPriority: 0.85,
  steps: [
    step("s1", { capability: "pyqs",         intent: "practice",       estimatedMinutes: 15, title: "PYQ patterns" }),
    step("s2", { capability: "mock-tests",   intent: "exam-readiness", estimatedMinutes: 40, title: "Sectional mock" }),
    step("s3", { capability: "mistake-book", intent: "review",         estimatedMinutes: 10, title: "Fix mistakes",
      adaptive: { skipIfAccuracyAbove: 0.9 },
    }),
    step("s4", { capability: "raman-tutor",  intent: "mentor",         estimatedMinutes: 8,  title: "Ask Raman", optional: true }),
  ],
});

// Recovery — 20-30 min
journeyLibrary.register({
  id: "j.recovery",
  title: "Recovery",
  description: "Rebuild from recent mistakes.",
  goal: "recovery",
  estimatedMinutes: [20, 45],
  difficulty: "medium",
  energy: "medium",
  tags: ["recovery", "revision"],
  entry: { minMinutesAvailable: 15, requiresRevisionLoad: 0.4 },
  completion: { minCompletedSteps: 2 },
  learningOutcomes: ["Mistake resolution", "Confidence recovery"],
  recommendationPriority: 0.75,
  steps: [
    step("s1", { capability: "mistake-book", intent: "review",   estimatedMinutes: 8,  title: "Surface misses" }),
    step("s2", { capability: "mock-tests",   intent: "recovery", estimatedMinutes: 15, title: "Recovery mock" }),
    step("s3", { capability: "flashcards",   intent: "memorize", estimatedMinutes: 8,  title: "Cement recall" }),
    step("s4", { capability: "revision",     intent: "revise",   estimatedMinutes: 8,  title: "Concept review", optional: true }),
  ],
});

// Concept Mastery
journeyLibrary.register({
  id: "j.concept-mastery",
  title: "Concept Mastery",
  description: "Take a single concept from exposure to mastery.",
  goal: "concept-mastery",
  estimatedMinutes: [40, 90],
  difficulty: "hard",
  energy: "high",
  tags: ["mastery"],
  entry: { minMinutesAvailable: 35 },
  completion: { minCompletedSteps: 4 },
  learningOutcomes: ["Concept mastery"],
  recommendationPriority: 0.5,
  steps: [
    step("s1", { capability: "reader",      intent: "learn",      estimatedMinutes: 15, title: "Learn" }),
    step("s2", { capability: "whiteboard",  intent: "understand", estimatedMinutes: 10, title: "Work through", optional: true }),
    step("s3", { capability: "quiz",        intent: "practice",   estimatedMinutes: 15, title: "Apply" }),
    step("s4", { capability: "mock-tests",  intent: "assessment", estimatedMinutes: 30, title: "Test" }),
    step("s5", { capability: "revision",    intent: "revise",     estimatedMinutes: 10, title: "Schedule revision" }),
  ],
});

// Confidence Builder
journeyLibrary.register({
  id: "j.confidence-builder",
  title: "Confidence Builder",
  description: "Easy wins to rebuild momentum.",
  goal: "confidence-builder",
  estimatedMinutes: [20, 40],
  difficulty: "easy",
  energy: "low",
  tags: ["warmup", "recovery"],
  entry: { minMinutesAvailable: 15, requiresLowConfidence: true },
  completion: { minCompletedSteps: 3 },
  learningOutcomes: ["Confidence lift"],
  recommendationPriority: 0.65,
  steps: [
    step("s1", { capability: "flashcards", intent: "memorize", estimatedMinutes: 8,  title: "Warm-up recall" }),
    step("s2", { capability: "quiz",       intent: "practice", estimatedMinutes: 10, title: "Easy quiz",
      payload: { capability: "quiz", intent: "practice", context: { difficulty: "easy" } },
    }),
    step("s3", { capability: "mock-tests", intent: "adaptive", estimatedMinutes: 15, title: "Adaptive mock" }),
    step("s4", { capability: "raman-tutor",intent: "reflection", estimatedMinutes: 5, title: "Positive review", optional: true }),
  ],
});
