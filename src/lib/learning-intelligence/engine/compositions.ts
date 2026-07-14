/**
 * Capability Compositions — reusable multi-step learning workflows.
 *
 * A composition is an ordered chain of capability+intent+duration steps.
 * Compositions become the vocabulary the Intelligence Engine uses when
 * the answer to "what next?" is a workflow, not a single tap.
 *
 * Additive: registering a composition never mutates the registry or
 * changes how capabilities launch.
 */

import type { CapabilityId, LearningIntent } from "@/lib/learning-capabilities";

export interface CompositionStep {
  capability: CapabilityId;
  intent?: LearningIntent;
  estimatedMinutes: number;
  reason?: string;
  optional?: boolean;
}

export interface Composition {
  id: string;
  title: string;
  description: string;
  tags: Array<
    "revision" | "sprint" | "recovery" | "mastery" | "warmup" | "assessment"
  >;
  steps: CompositionStep[];
  minMinutes: number;
  maxMinutes: number;
}

class CompositionRegistry {
  private byId = new Map<string, Composition>();

  register(c: Composition): void { this.byId.set(c.id, c); }

  get(id: string): Composition | undefined { return this.byId.get(id); }
  list(): Composition[] { return Array.from(this.byId.values()); }

  /** Pick the composition that fits the tag + minutes envelope best. */
  bestFor(tag: Composition["tags"][number], minutes: number): Composition | null {
    const candidates = this.list()
      .filter((c) => c.tags.includes(tag))
      .filter((c) => minutes >= c.minMinutes * 0.6);
    if (!candidates.length) return null;
    return candidates.sort((a, b) => {
      const distA = Math.abs(minutes - (a.minMinutes + a.maxMinutes) / 2);
      const distB = Math.abs(minutes - (b.minMinutes + b.maxMinutes) / 2);
      return distA - distB;
    })[0];
  }
}

export const compositions = new CompositionRegistry();

compositions.register({
  id: "quick-revision",
  title: "Quick Revision",
  description: "Refresh recently learned material in a short window.",
  tags: ["revision", "warmup"],
  minMinutes: 10, maxMinutes: 25,
  steps: [
    { capability: "reader",     intent: "revise",   estimatedMinutes: 5,  reason: "Skim key sections" },
    { capability: "notes",      intent: "review",   estimatedMinutes: 5,  reason: "Read your notes" },
    { capability: "flashcards", intent: "memorize", estimatedMinutes: 8,  reason: "Lock recall" },
    { capability: "quiz",       intent: "practice", estimatedMinutes: 7,  reason: "Verify" },
  ],
});

compositions.register({
  id: "exam-sprint",
  title: "Exam Sprint",
  description: "Full-cycle sprint when the exam is close.",
  tags: ["sprint", "assessment"],
  minMinutes: 60, maxMinutes: 150,
  steps: [
    { capability: "pyqs",         intent: "practice",       estimatedMinutes: 20, reason: "Reinforce patterns" },
    { capability: "mock-tests",   intent: "exam-readiness", estimatedMinutes: 60, reason: "Simulate the real thing" },
    { capability: "mistake-book", intent: "review",         estimatedMinutes: 15, reason: "Fix what you missed" },
    { capability: "raman-tutor",  intent: "mentor",         estimatedMinutes: 10, reason: "Clarify sticking points", optional: true },
  ],
});

compositions.register({
  id: "recovery",
  title: "Recovery",
  description: "Rebuild from recent mistakes.",
  tags: ["recovery", "revision"],
  minMinutes: 25, maxMinutes: 60,
  steps: [
    { capability: "mistake-book", intent: "review",   estimatedMinutes: 10, reason: "Surface the misses" },
    { capability: "mock-tests",   intent: "recovery", estimatedMinutes: 20, reason: "Retry the same terrain" },
    { capability: "revision",     intent: "revise",   estimatedMinutes: 15, reason: "Revise the concepts" },
    { capability: "flashcards",   intent: "memorize", estimatedMinutes: 10, reason: "Cement recall" },
  ],
});

compositions.register({
  id: "concept-mastery",
  title: "Concept Mastery",
  description: "Take a single concept from exposure to mastery.",
  tags: ["mastery"],
  minMinutes: 40, maxMinutes: 90,
  steps: [
    { capability: "reader",      intent: "learn",       estimatedMinutes: 15, reason: "Learn the concept" },
    { capability: "whiteboard",  intent: "understand",  estimatedMinutes: 10, reason: "Work it out visually", optional: true },
    { capability: "quiz",        intent: "practice",    estimatedMinutes: 15, reason: "Apply it" },
    { capability: "mock-tests",  intent: "assessment",  estimatedMinutes: 30, reason: "Test under pressure" },
    { capability: "revision",    intent: "revise",      estimatedMinutes: 10, reason: "Schedule review" },
  ],
});
