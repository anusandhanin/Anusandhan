/**
 * Concept-based planner helpers. The existing planner UI can call these
 * to schedule concepts instead of chapters/pages. It does NOT replace
 * the planner — it feeds it concept-scoped work items.
 */

import { weakConcepts, examConcepts } from "./retrieval";
import { getState } from "./state";
import { recoveryRecommendations } from "./reasoning";
import { conceptRegistry } from "./registry";
import type { Concept, ConceptId } from "./types";

export type ConceptPlanIntent = "review" | "practice" | "recover" | "master" | "revise";

export interface ConceptPlanItem {
  conceptId: ConceptId;
  intent: ConceptPlanIntent;
  reason: string;
  estimatedMinutes: number;
  priority: number;
}

export function planConceptsForToday(userId: string, opts: { exam?: string; capacityMinutes?: number } = {}): ConceptPlanItem[] {
  const capacity = opts.capacityMinutes ?? 60;
  const weak = weakConcepts(userId, 10);
  const examList = opts.exam ? examConcepts(opts.exam, 20) : [];
  const seen = new Set<ConceptId>();
  const items: ConceptPlanItem[] = [];

  const push = (c: Concept, intent: ConceptPlanIntent, reason: string, minutes: number) => {
    if (seen.has(c.id)) return;
    seen.add(c.id);
    const state = getState(userId, c.id);
    items.push({
      conceptId: c.id,
      intent,
      reason,
      estimatedMinutes: minutes,
      priority: state.learningPriority,
    });
  };

  for (const c of weak) {
    const state = getState(userId, c.id);
    const intent: ConceptPlanIntent = state.revisionStatus === "overdue" ? "revise"
      : state.mastery < 0.4 ? "recover"
      : state.mastery < 0.7 ? "practice"
      : "master";
    push(c, intent, describe(intent, c.title), intent === "recover" ? 20 : 12);
  }

  for (const c of examList) push(c, "review", `High-weight ${opts.exam} concept`, 8);

  items.sort((a, b) => b.priority - a.priority);
  let used = 0;
  const budgeted: ConceptPlanItem[] = [];
  for (const item of items) {
    if (used + item.estimatedMinutes > capacity) continue;
    used += item.estimatedMinutes;
    budgeted.push(item);
  }
  return budgeted;
}

export function planRecoveryFor(userId: string, weakConceptId: ConceptId): ConceptPlanItem[] {
  const ids = recoveryRecommendations(userId, weakConceptId);
  return ids
    .map((id) => conceptRegistry.get(id))
    .filter((c): c is Concept => Boolean(c))
    .map((c) => ({
      conceptId: c.id,
      intent: "recover" as const,
      reason: `Prerequisite for mastering ${weakConceptId}`,
      estimatedMinutes: 15,
      priority: getState(userId, c.id).learningPriority,
    }));
}

function describe(intent: ConceptPlanIntent, title: string): string {
  switch (intent) {
    case "recover": return `Recover fundamentals of ${title}`;
    case "revise": return `Revise ${title} — retention is fading`;
    case "practice": return `Practice questions on ${title}`;
    case "master": return `Push ${title} toward mastery`;
    case "review": return `Quick review of ${title}`;
  }
}
