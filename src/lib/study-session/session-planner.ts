/**
 * Study Session Planner — turns a session type + context into a StudyStep[].
 * Reuses Learning Intelligence + Knowledge Graph via injection; never
 * duplicates planning logic from Revision / Practice / Daily Mission.
 */

import { canonicalFlow, step, totalMinutes, type StudyStep, type StudyStepKind } from "./session-timeline";

export type SessionType =
  | "quick" | "deep" | "revision" | "practice"
  | "weak_topic" | "exam_countdown" | "custom" | "ai_recommended";

export type PlannerContext = {
  user_id: string;
  correlation_id?: string;
  concept_ids?: string[];
  weak_concept_ids?: string[];
  note_id?: string;
  chapter_id?: string;
  exam?: string;
  days_to_exam?: number;
  minutes_available?: number;
  preferred_kinds?: StudyStepKind[];
};

export type StudyPlan = {
  id: string;
  user_id: string;
  correlation_id: string;
  type: SessionType;
  generated_at: string;
  target_minutes: number;
  steps: StudyStep[];
};

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function clampToBudget(steps: StudyStep[], budget: number): StudyStep[] {
  const out: StudyStep[] = [];
  let used = 0;
  for (const s of steps) {
    if (used + s.estimated_minutes > budget && out.length) break;
    out.push(s);
    used += s.estimated_minutes;
    if (used >= budget) break;
  }
  return out.length ? out : steps.slice(0, 1);
}

export function planSession(input: {
  type: SessionType; context: PlannerContext;
}): StudyPlan {
  const { type, context } = input;
  const concept_ids = context.concept_ids ?? context.weak_concept_ids;
  const flowOpts = { concept_ids, note_id: context.note_id, chapter_id: context.chapter_id };
  let steps: StudyStep[];
  switch (type) {
    case "quick":
      steps = [
        step("warmup",       "Warm-up",   "Prime your working memory",        2, { concept_ids }),
        step("reading",      "Reading",   "Quick focused read",               6, { concept_ids, ref: flowOpts }),
        step("practice",     "Practice",  "Short adaptive set",               6, { concept_ids }),
        step("reflection",   "Reflection","Rate confidence",                  1),
      ];
      break;
    case "deep":
      steps = canonicalFlow(flowOpts);
      break;
    case "revision":
      steps = [
        step("warmup",     "Warm-up",   "Recall prior context",             2),
        step("revision",   "Revision",  "Spaced-repetition sweep",         18, { concept_ids }),
        step("flashcards", "Flashcards","Reinforce due cards",              6, { concept_ids }),
        step("reflection", "Reflection","Confidence check",                 2),
        step("summary",    "Summary",   "Recap what stuck",                 2),
      ];
      break;
    case "practice":
      steps = [
        step("warmup",   "Warm-up",  "Prime the topic",              2, { concept_ids }),
        step("practice", "Practice", "Adaptive question set",       20, { concept_ids }),
        step("revision", "Revision", "Recover missed concepts",      5, { concept_ids }),
        step("reflection","Reflection","Note takeaways",             2),
      ];
      break;
    case "weak_topic":
      steps = [
        step("warmup",         "Warm-up",         "Frame the weak concept",     2, { concept_ids }),
        step("ai_explanation", "AI Explanation",  "Get a fresh explanation",     5, { concept_ids }),
        step("practice",       "Practice",        "Targeted questions",         12, { concept_ids }),
        step("revision",       "Revision",        "Consolidate",                 6, { concept_ids }),
        step("summary",        "Summary",         "Confidence recap",            2),
      ];
      break;
    case "exam_countdown": {
      const short = (context.days_to_exam ?? 30) <= 3;
      steps = [
        step("warmup",     "Warm-up",   "High-yield recall",                    2, { concept_ids }),
        step("revision",   "Revision",  short ? "Blitz weak spots" : "Deep pass", short ? 20 : 25, { concept_ids }),
        step("practice",   "Practice",  "Mock-style questions",                15, { concept_ids }),
        step("summary",    "Summary",   "Exam-day checklist",                   3),
        step("next_recommendation", "Next", "What to do tomorrow",              1),
      ];
      break;
    }
    case "ai_recommended":
      steps = canonicalFlow(flowOpts);
      break;
    case "custom":
    default:
      steps = context.preferred_kinds && context.preferred_kinds.length
        ? context.preferred_kinds.map((k, i) =>
            step(k, k.replace(/_/g, " "), `Custom ${k}`, 5 + i, { concept_ids }))
        : canonicalFlow(flowOpts);
  }

  const budget = context.minutes_available ?? totalMinutes(steps);
  const clamped = clampToBudget(steps, budget);
  return {
    id: genId("plan"),
    user_id: context.user_id,
    correlation_id: context.correlation_id ?? genId("cor"),
    type,
    generated_at: new Date().toISOString(),
    target_minutes: totalMinutes(clamped),
    steps: clamped,
  };
}
