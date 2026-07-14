/**
 * Decision Graph — configurable, weighted transitions between
 * capabilities. Replaces hardcoded "after mock, show mistake book" style
 * rules. Nodes are capability ids; edges carry a weight + trigger.
 *
 * The engine consults the graph when generating compositions and
 * post-completion recommendations. Adding an edge requires no engine
 * change — just call `registerEdge()` from an adapter.
 */

import type { CapabilityId } from "@/lib/learning-capabilities";

export type GraphTrigger =
  | "weak-topic" | "low-confidence" | "forgotten"
  | "mistake-heavy" | "exam-approaching" | "streak-break"
  | "concept-learned" | "post-completion" | "fatigued";

export interface DecisionEdge {
  from: CapabilityId;
  to: CapabilityId;
  weight: number;           // 0..1
  trigger?: GraphTrigger;
  reason?: string;
}

class DecisionGraph {
  private edges: DecisionEdge[] = [];

  register(edge: DecisionEdge): void {
    this.edges.push(edge);
  }

  registerMany(edges: DecisionEdge[]): void {
    edges.forEach((e) => this.register(e));
  }

  neighborsOf(from: CapabilityId, trigger?: GraphTrigger): DecisionEdge[] {
    return this.edges
      .filter((e) => e.from === from && (!trigger || !e.trigger || e.trigger === trigger))
      .sort((a, b) => b.weight - a.weight);
  }

  triggerEdges(trigger: GraphTrigger): DecisionEdge[] {
    return this.edges.filter((e) => e.trigger === trigger)
      .sort((a, b) => b.weight - a.weight);
  }

  all(): DecisionEdge[] { return this.edges.slice(); }

  clear(): void { this.edges = []; }
}

export const decisionGraph = new DecisionGraph();

// Sensible defaults — additive; any adapter may extend or override.
decisionGraph.registerMany([
  { from: "reader",      to: "notes",       weight: 0.6, trigger: "concept-learned", reason: "Capture what you just read" },
  { from: "notes",       to: "flashcards",  weight: 0.7, trigger: "concept-learned", reason: "Lock it into memory" },
  { from: "flashcards",  to: "quiz",        weight: 0.7, trigger: "post-completion", reason: "Test what you memorized" },
  { from: "quiz",        to: "mock-tests",  weight: 0.6, trigger: "post-completion", reason: "Scale up to full-length practice" },
  { from: "quiz",        to: "mistake-book",weight: 0.85, trigger: "mistake-heavy",  reason: "Fix mistakes while fresh" },
  { from: "mock-tests",  to: "mistake-book",weight: 0.9, trigger: "post-completion", reason: "Review incorrect answers" },
  { from: "mock-tests",  to: "revision",    weight: 0.7, trigger: "post-completion", reason: "Revise weak sections" },
  { from: "mistake-book",to: "revision",    weight: 0.8, trigger: "forgotten",       reason: "Revise underlying concepts" },
  { from: "revision",    to: "quiz",        weight: 0.6, trigger: "post-completion", reason: "Verify recovery" },
  { from: "raman-tutor", to: "quiz",        weight: 0.55,trigger: "concept-learned", reason: "Check understanding" },
  { from: "flashcards",  to: "raman-tutor", weight: 0.5, trigger: "low-confidence",  reason: "Ask Raman to unblock" },
]);
