// Slice 7 — Student Learning Intelligence: client hook + AI prompt builder.
//
// Every surface (Daily Mission, Raman, Dashboard, Revision Planner, Mocks,
// Classroom, Notifications) reads from `useStudentLearningIntelligence()`.
// It piggybacks on the SIL learning-event bus, so any completed learning
// action already invalidates this query — no bespoke wiring needed.

import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getStudentLearningIntelligence,
  type StudentLearningIntelligence,
} from "@/lib/student-learning-intelligence.functions";
import { STUDENT_INTELLIGENCE_KEY } from "@/lib/student-intelligence";

export const STUDENT_LEARNING_INTELLIGENCE_KEY = [
  ...STUDENT_INTELLIGENCE_KEY,
  "adaptive",
] as const;

export function useStudentLearningIntelligence() {
  const fn = useServerFn(getStudentLearningIntelligence);
  return useQuery<StudentLearningIntelligence>({
    queryKey: STUDENT_LEARNING_INTELLIGENCE_KEY,
    queryFn: () => fn(),
    staleTime: 30_000,
  });
}

/**
 * Compact AI prompt block Raman (and every AI feature) receives automatically
 * on top of the exam-context block. Keeps token cost bounded while carrying
 * the adaptive signals a mentor would use: mastery bands, forgetting risk,
 * ability θ, consistency, readiness drivers, next best actions.
 */
export function buildStudentLearningPromptBlock(
  sli: StudentLearningIntelligence | null | undefined,
): string | null {
  if (!sli) return null;
  const lines: string[] = [];
  lines.push("# Student Learning Intelligence (auto-injected)");
  if (sli.exam_slug) lines.push(`- Exam: ${sli.exam_slug}`);
  lines.push(
    `- Ability θ: ${sli.adaptive.ability_theta} · suggested difficulty: ${sli.adaptive.suggested_band} · explanation depth: ${sli.adaptive.ai_explanation_depth}`,
  );
  lines.push(
    `- Daily: streak ${sli.daily.streak_current} (best ${sli.daily.streak_longest}) · today ${sli.daily.today_minutes}m · consistency ${(sli.daily.consistency_score * 100).toFixed(0)}% · momentum ${sli.daily.learning_momentum} · burnout ${sli.daily.burnout_risk}`,
  );
  lines.push(
    `- Readiness: ${sli.readiness.score}% (${sli.readiness.delta_7d >= 0 ? "+" : ""}${sli.readiness.delta_7d} vs baseline) — ${sli.readiness.narrative}`,
  );

  const due = sli.knowledge_graph.due_for_review.slice(0, 5);
  if (due.length) {
    lines.push("- Forgetting risk (revise now):");
    for (const n of due) {
      lines.push(
        `  · ${n.title} — retention ${(n.retention_score * 100).toFixed(0)}%, forget-prob ${(n.forgetting_probability * 100).toFixed(0)}%`,
      );
    }
  }

  const weak = sli.knowledge_graph.weak.slice(0, 5);
  if (weak.length) lines.push(`- Weak concepts: ${weak.map((n) => n.title).join(", ")}`);
  const strong = sli.knowledge_graph.strong.slice(0, 5);
  if (strong.length) lines.push(`- Strong concepts: ${strong.map((n) => n.title).join(", ")}`);

  if (sli.recommendations.length) {
    lines.push("- Next best actions:");
    for (const r of sli.recommendations.slice(0, 4)) {
      lines.push(`  · [P${r.priority}] ${r.title} — ${r.reason}`);
    }
  }

  lines.push("");
  lines.push(
    "Guidance: adapt explanation depth to the ability θ above; prefer forgetting-risk topics for spontaneous revision; never ask the learner to repeat mastery, streak, or readiness — you already have them. When answering \"what should I study\", \"why did my readiness drop\", \"what am I forgetting\", or \"which topic should I revise\", ground the reply in this block.",
  );
  return lines.join("\n");
}
