// Slice 2.3 — Student Intelligence Layer: client hook + event bus.
//
// Every module reads the SAME intelligence snapshot via `useStudentIntelligence`.
// When any module completes a meaningful learning action it calls
// `emitLearningEvent(kind)` — the bus invalidates all downstream queries so
// Dashboard, Raman context, Recommendations, Revision queue, Performance
// dashboard and Timeline all refresh in lockstep without bespoke wiring.

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getStudentIntelligence, type StudentIntelligence } from "@/lib/student-intelligence.functions";

export type LearningEventKind =
  | "quiz.completed"
  | "mock.completed"
  | "pyq.completed"
  | "flashcards.reviewed"
  | "notes.generated"
  | "notes.viewed"
  | "mindmap.created"
  | "mindmap.viewed"
  | "planner.completed"
  | "revision.completed"
  | "raman.chat.completed"
  | "profile.updated"
  | "daily_mission.completed";

export const STUDENT_INTELLIGENCE_KEY = ["student-intelligence"] as const;

// Query keys touched by the SIL — one canonical list so we never miss a
// consumer when an event fires.
const INVALIDATE_ON_EVENT = [
  STUDENT_INTELLIGENCE_KEY,
  ["recommendations"],
  ["performance-snapshot"],
  ["weak-topics"],
  ["strong-topics"],
  ["exam-profile"],
  ["learning-timeline"],
  ["nova-context"],
  ["daily-briefing"],
  ["revision-plan"],
  ["daily-mission"],
];

export function useStudentIntelligence(opts?: { enabled?: boolean }) {
  const fn = useServerFn(getStudentIntelligence);
  return useQuery<StudentIntelligence>({
    queryKey: STUDENT_INTELLIGENCE_KEY,
    queryFn: () => fn(),
    staleTime: 30_000,
    enabled: opts?.enabled ?? true,
  });
}

/**
 * Central learning event bus. Any module that mutates learner state
 * (finished quiz, reviewed flashcards, submitted PYQ, opened notes…)
 * should call this so every SIL consumer refreshes together.
 */
export function useEmitLearningEvent() {
  const qc = useQueryClient();
  return (_kind: LearningEventKind, _payload?: Record<string, unknown>) => {
    for (const key of INVALIDATE_ON_EVENT) qc.invalidateQueries({ queryKey: key });
  };
}

/**
 * Build the compact prompt block Raman (and every AI feature) should
 * receive automatically. Keeps token cost bounded while carrying the
 * things a mentor would remember about the learner.
 */
export function buildStudentIntelligencePromptBlock(si: StudentIntelligence | null | undefined): string | null {
  if (!si) return null;
  const p = si.performance;
  const lines: string[] = [];
  lines.push("# Student Intelligence (auto-injected)");
  if (si.identity?.exam_slug) {
    lines.push(`- Exam: ${si.identity.exam_slug}${si.identity.target_year ? ` ${si.identity.target_year}` : ""}`);
  }
  if (si.identity?.preparation_level) lines.push(`- Preparation level: ${si.identity.preparation_level}`);
  if (si.identity?.daily_study_minutes) lines.push(`- Daily study target: ${si.identity.daily_study_minutes} min`);
  lines.push(`- Readiness: ${Math.round(p.exam_readiness ?? 0)}%  ·  Overall accuracy: ${Math.round(p.overall_accuracy ?? 0)}%`);
  lines.push(`- Streak: ${p.streak?.current ?? 0} (best ${p.streak?.longest ?? 0})  ·  Today: ${p.study_time?.today_minutes ?? 0}m`);
  lines.push(`- Mastery: ${p.mastery?.mastered ?? 0} mastered, ${p.mastery?.progressing ?? 0} progressing, ${p.mastery?.weak ?? 0} weak`);
  if (si.mastery.weak.length) {
    lines.push(`- Weak topics: ${si.mastery.weak.slice(0, 5).map((t) => t.title).join(", ")}`);
  }
  if (si.mastery.strong.length) {
    lines.push(`- Strong topics: ${si.mastery.strong.slice(0, 5).map((t) => t.title).join(", ")}`);
  }
  if (si.revision.queue_size > 0) {
    lines.push(`- Revision due: ${si.revision.overdue.length} overdue, ${si.revision.due_today.length} today, ${si.revision.due_tomorrow.length} tomorrow`);
  }
  if (si.recommendations.length) {
    lines.push("- Top next actions:");
    for (const r of si.recommendations.slice(0, 3)) {
      lines.push(`  · [P${r.priority}] ${r.title} — ${r.reason}`);
    }
  }
  lines.push("");
  lines.push("Guidance: never ask the learner to repeat exam, weak topics, streak, or current recommendations — you already have them above. Prefer weak topics for examples/drills; reinforce strong topics only when the learner requests it.");
  return lines.join("\n");
}
