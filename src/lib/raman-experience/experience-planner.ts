/**
 * Experience Planner — turns an IntentSignal into a multi-agent
 * execution plan. Reuses the AI Orchestrator (via executor); this module
 * only shapes the DAG.
 */

import type { CapabilityId } from "./experience-capabilities";
import { getCapability } from "./experience-capabilities";
import type { IntentSignal } from "./experience-router";
import type { ExperienceContext } from "./experience-context";

export type ExecutionMode = "single" | "parallel" | "sequential" | "conditional";

export type PlanStep = {
  id: string;
  capability: CapabilityId;
  mode: ExecutionMode;
  depends_on: string[];
  optional: boolean;
  reason: string;
  input_hint?: Record<string, unknown>;
};

export type ExperiencePlan = {
  id: string;
  correlation_id: string;
  user_id: string;
  intent: IntentSignal["intent"];
  mode: ExecutionMode;
  steps: PlanStep[];
  fallback: CapabilityId[];
  aggregation: "merge" | "primary+context" | "sequential-chain";
};

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function stepFor(
  capability: CapabilityId, depends_on: string[], optional = false, reason = "",
): PlanStep {
  return {
    id: `step_${capability}_${Math.random().toString(36).slice(2, 6)}`,
    capability, mode: "single", depends_on, optional, reason,
  };
}

/**
 * Canonical intent → capability graphs. Each intent gets a small DAG
 * chosen to reflect the spec's routing tables.
 */
export function planForIntent(
  signal: IntentSignal, context: ExperienceContext,
): ExperiencePlan {
  const base = {
    id: genId("plan"),
    correlation_id: context.correlation_id,
    user_id: context.user_id,
    intent: signal.intent,
  };

  const wrap = (
    steps: PlanStep[], mode: ExecutionMode,
    aggregation: ExperiencePlan["aggregation"],
    fallback: CapabilityId[] = ["content-generator"],
  ): ExperiencePlan => ({ ...base, mode, steps, fallback, aggregation });

  switch (signal.intent) {
    case "explain-concept": {
      const kg      = stepFor("knowledge-graph", [], true, "concept expansion");
      const ground  = stepFor("reader-grounding", [], true, "current context");
      const content = stepFor("content-generator", [kg.id, ground.id], false, "compose explanation");
      const analytics = stepFor("analytics-readiness", [], true, "personalize depth");
      return wrap([kg, ground, analytics, content], "sequential", "primary+context");
    }
    case "generate-notes":
    case "summarize-chapter": {
      const ground  = stepFor("reader-grounding", [], true, "grounding pack");
      const content = stepFor("content-generator", [ground.id], false, "compose notes");
      const notes   = stepFor("notes", [content.id], true, "persist to workspace");
      return wrap([ground, content, notes], "sequential", "sequential-chain");
    }
    case "create-flashcards": {
      const kg      = stepFor("knowledge-graph", [], true, "concept anchors");
      const content = stepFor("content-generator", [kg.id], false, "card drafts");
      const cards   = stepFor("flashcards", [content.id], false, "materialize cards");
      return wrap([kg, content, cards], "sequential", "sequential-chain");
    }
    case "build-mock": {
      const pyq   = stepFor("pyq-intelligence", [], true, "PYQ patterns");
      const exam  = stepFor("exam-architect", [], true, "blueprint");
      const kg    = stepFor("knowledge-graph", [], true, "concept coverage");
      const mock  = stepFor("mock-architect", [pyq.id, exam.id, kg.id], false, "assemble mock");
      return wrap([pyq, exam, kg, mock], "parallel", "primary+context");
    }
    case "generate-quiz": {
      const ground  = stepFor("reader-grounding", [], true, "grounding");
      const content = stepFor("content-generator", [ground.id], true, "question drafts");
      const practice= stepFor("practice", [content.id], false, "adaptive delivery");
      return wrap([ground, content, practice], "sequential", "sequential-chain");
    }
    case "plan-revision": {
      const kg   = stepFor("knowledge-graph", [], true, "weak-topic map");
      const srs  = stepFor("spaced-repetition", [], true, "due queue");
      const cards= stepFor("flashcards", [], true, "candidate cards");
      const rev  = stepFor("revision", [kg.id, srs.id, cards.id], false, "assemble plan");
      const mission = stepFor("daily-mission", [rev.id], true, "attach to mission");
      return wrap([kg, srs, cards, rev, mission], "sequential", "primary+context");
    }
    case "check-readiness": {
      const kg    = stepFor("knowledge-graph", [], true, "coverage");
      const exam  = stepFor("exam-architect", [], true, "blueprint diff");
      const a     = stepFor("analytics-readiness", [kg.id, exam.id], false, "readiness score");
      return wrap([kg, exam, a], "parallel", "primary+context");
    }
    case "find-weakness": {
      const li  = stepFor("learning-intelligence", [], false, "weakness map");
      const kg  = stepFor("knowledge-graph", [li.id], true, "prereqs");
      const a   = stepFor("analytics-readiness", [li.id], true, "context");
      return wrap([li, kg, a], "sequential", "primary+context");
    }
    case "create-study-plan":
    case "next-best-action": {
      const li  = stepFor("learning-intelligence", [], false, "next actions");
      const dm  = stepFor("daily-mission", [li.id], true, "materialize mission");
      const ss  = stepFor("study-session", [li.id], true, "session plan");
      return wrap([li, dm, ss], "sequential", "primary+context");
    }
    case "recommend-resources": {
      const kg  = stepFor("knowledge-graph", [], true, "related resources");
      const li  = stepFor("learning-intelligence", [], true, "personalization");
      const c   = stepFor("content-generator", [kg.id, li.id], false, "compose picks");
      return wrap([kg, li, c], "parallel", "merge");
    }
    case "answer-doubt":
    case "small-talk":
    default: {
      const ground  = stepFor("reader-grounding", [], true, "context if present");
      const content = stepFor("content-generator", [ground.id], false, "compose reply");
      return wrap([ground, content], "sequential", "sequential-chain",
        ["ai-orchestrator", "content-generator"]);
    }
  }
}

/** Return only steps whose capability descriptor is registered. */
export function reachableSteps(plan: ExperiencePlan): PlanStep[] {
  return plan.steps.filter((s) => Boolean(getCapability(s.capability)));
}
