// Phase 3.1a — AI Daily Mission Engine (client-side composition).
//
// Reuses the Student Intelligence Layer, Revision Intelligence Engine and
// Recommendation Engine. No new schema, no duplicated analytics — the
// mission is a *view* over signals already computed by shipped engines.
//
// Every module that mutates learner state fires `emitLearningEvent(...)`,
// which invalidates SIL + recommendations + revision-plan; those are the
// exact inputs of this hook, so the mission dynamically recalculates after
// every completed task automatically — no bespoke wiring required.

import { useMemo } from "react";
import type React from "react";
import {
  BookOpen, Brain, Coffee, GraduationCap, Layers, MessageSquare,
  NotebookPen, RefreshCw, Rocket, Sparkles, Target, Zap,
} from "lucide-react";
import { useStudentIntelligence } from "@/lib/student-intelligence";
import { useRecommendations } from "@/components/recommendations/next-actions";
import { useRevisionPlan } from "@/components/revision/revision-intelligence-card";
import type { Recommendation } from "@/lib/recommendations.functions";
import type { RevisionItem } from "@/lib/revision.functions";

export type MissionType =
  | "quick"      // 5–10 min
  | "short"     // ~20 min
  | "standard"  // ~60 min
  | "deep"      // ~120 min
  | "weekend"   // ~180+ min
  | "sprint";   // adaptive (uses SIL daily target)

export const MISSION_TYPES: { key: MissionType; label: string; minutes: number; blurb: string }[] = [
  { key: "quick",    label: "Quick",     minutes: 10,  blurb: "5–10 minutes" },
  { key: "short",    label: "Short",     minutes: 20,  blurb: "About 20 minutes" },
  { key: "standard", label: "Standard",  minutes: 60,  blurb: "1 hour focused" },
  { key: "deep",     label: "Deep",      minutes: 120, blurb: "2 hour deep work" },
  { key: "weekend",  label: "Weekend",   minutes: 210, blurb: "3–5 hours" },
  { key: "sprint",   label: "Exam sprint", minutes: 0, blurb: "Adaptive to your streak" },
];

export type MissionTaskKind =
  | "learn" | "revise" | "practice" | "quiz" | "mindmap"
  | "raman" | "challenge" | "break" | "notes" | "flashcards" | "pyq";

export type MissionTask = {
  id: string;
  kind: MissionTaskKind;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
  reason: string;
  benefit: string;
  minutes: number;
  difficulty: "easy" | "medium" | "hard";
  priority: 1 | 2 | 3;
  cta: { label: string; to: string };
  done?: boolean;
};

export type DailyMission = {
  greeting: string;
  goalLine: string;
  coachMessage: string;
  totalMinutes: number;
  progressPct: number;
  completedCount: number;
  tasks: MissionTask[];
  missionType: MissionType;
  readiness: number;
  streak: number;
  loading: boolean;
};

const ICON: Record<MissionTaskKind, React.ComponentType<{ className?: string }>> = {
  learn: BookOpen, revise: RefreshCw, practice: Zap, quiz: Target,
  mindmap: Brain, raman: MessageSquare, challenge: Rocket,
  break: Coffee, notes: NotebookPen, flashcards: Layers, pyq: GraduationCap,
};

function greetingFor(name: string): string {
  const h = new Date().getHours();
  const g = h < 5 ? "Late night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 21 ? "Good evening" : "Good night";
  return `${g}, ${name} 👋`;
}

function kindForRecommendation(k: Recommendation["kind"]): MissionTaskKind {
  switch (k) {
    case "study_notes": return "notes";
    case "flashcards": return "flashcards";
    case "mind_map": return "mindmap";
    case "pyq_practice": return "pyq";
    case "ai_practice":
    case "chapter_quiz": return "quiz";
    case "mini_mock":
    case "full_mock": return "practice";
    case "revision": return "revise";
    case "ask_raman": return "raman";
    case "continue_session": return "learn";
    case "daily_mission": return "challenge";
    default: return "learn";
  }
}

function difficultyFor(minutes: number, priority: number): MissionTask["difficulty"] {
  if (priority === 1 && minutes >= 15) return "hard";
  if (minutes >= 15) return "medium";
  return "easy";
}

function revisionToTask(r: RevisionItem, idx: number): MissionTask {
  return {
    id: `rev-${r.concept_id}-${idx}`,
    kind: "revise",
    icon: ICON.revise,
    title: `Revise ${r.title}`,
    subtitle: [r.subject, r.chapter].filter(Boolean).join(" · ") || undefined,
    reason: r.days_since != null
      ? `Retention has dropped to ${r.retention}% (${r.days_since}d since practice).`
      : `Never revised — lock this in before it fades.`,
    benefit: `Restores retention and lifts mastery on ${r.title}.`,
    minutes: r.estimated_minutes,
    difficulty: r.mastery < 0.4 ? "hard" : r.mastery < 0.7 ? "medium" : "easy",
    priority: r.priority > 60 ? 1 : r.priority > 30 ? 2 : 3,
    cta: r.cta,
  };
}

function recToTask(r: Recommendation, idx: number): MissionTask {
  const kind = kindForRecommendation(r.kind);
  return {
    id: `rec-${r.id}-${idx}`,
    kind,
    icon: ICON[kind],
    title: r.title,
    subtitle: r.topic ? [r.topic.subject, r.topic.chapter].filter(Boolean).join(" · ") || undefined : undefined,
    reason: r.reason,
    benefit: r.benefit,
    minutes: r.estimated_minutes,
    difficulty: difficultyFor(r.estimated_minutes, r.priority),
    priority: r.priority,
    cta: r.cta,
  };
}

/**
 * Insert 5-min breaks after every ~25 min of continuous study, up to the
 * target minutes. Keeps the plan Pomodoro-friendly without overriding
 * task selection.
 */
function withBreaks(tasks: MissionTask[]): MissionTask[] {
  const out: MissionTask[] = [];
  let sinceBreak = 0;
  let bi = 0;
  for (const t of tasks) {
    out.push(t);
    sinceBreak += t.minutes;
    if (sinceBreak >= 25) {
      bi++;
      out.push({
        id: `break-${bi}`,
        kind: "break",
        icon: ICON.break,
        title: "Take a 5-min break",
        reason: "Short breaks preserve focus and consolidate memory.",
        benefit: "Sustains attention for the next study block.",
        minutes: 5,
        difficulty: "easy",
        priority: 3,
        cta: { label: "Skip", to: "/dashboard" },
      });
      sinceBreak = 0;
    }
  }
  return out;
}

function buildCoachMessage(args: {
  weakTopics: string[]; strongTopics: string[]; readiness: number;
  streak: number; targetMin: number; taskCount: number;
}): string {
  const { weakTopics, strongTopics, readiness, streak, targetMin, taskCount } = args;
  const parts: string[] = [];
  if (strongTopics[0] && weakTopics[0]) {
    parts.push(`Yesterday you were strong on ${strongTopics[0]}. Today we'll strengthen ${weakTopics[0]}.`);
  } else if (weakTopics[0]) {
    parts.push(`Today we'll focus on ${weakTopics[0]} — your biggest lever right now.`);
  } else {
    parts.push(`Let's keep the momentum going.`);
  }
  const lift = Math.max(1, Math.round(Math.min(4, (100 - readiness) / 20)));
  parts.push(`Finishing today's ${taskCount}-step mission (~${targetMin} min) should raise your exam readiness by about ${lift}%.`);
  if (streak >= 3) parts.push(`Streak: ${streak} days — don't break the chain 🔥`);
  return parts.join(" ");
}

function buildGoalLine(weakTopics: string[], readiness: number): string {
  if (weakTopics[0]) return `Move ${weakTopics[0]} out of the weak zone`;
  if (readiness < 60) return `Push exam readiness past ${Math.min(100, Math.round(readiness) + 5)}%`;
  return `Sharpen your strongest topics for exam day`;
}

export function useDailyMission(missionType: MissionType = "standard"): DailyMission {
  const si = useStudentIntelligence();
  const revision = useRevisionPlan();
  const recs = useRecommendations();

  return useMemo<DailyMission>(() => {
    const loading = si.isLoading || revision.isLoading || recs.isLoading;
    const sil = si.data;
    const plan = revision.data;
    const recList = recs.data ?? [];

    const dailyTarget = sil?.identity?.daily_study_minutes ?? 60;
    const spec = MISSION_TYPES.find((m) => m.key === missionType) ?? MISSION_TYPES[2];
    const targetMinutes = spec.key === "sprint" ? Math.max(30, dailyTarget) : spec.minutes;

    const weakTopics = (sil?.mastery.weak ?? []).map((t) => t.title).filter(Boolean);
    const strongTopics = (sil?.mastery.strong ?? []).map((t) => t.title).filter(Boolean);
    const readiness = Math.round(sil?.performance?.exam_readiness ?? 0);
    const streak = sil?.performance?.streak?.current ?? 0;
    const firstName = "there"; // Kept generic; hero owns the personalized greeting.

    // Task assembly:
    // 1) Overdue/today revisions (highest priority)
    // 2) Top recommendations (dedupe by CTA target)
    // 3) Fill remaining minutes with additional revisions
    const seen = new Set<string>();
    const chosen: MissionTask[] = [];
    let remaining = targetMinutes;

    const missionRevisions = plan?.mission?.items ?? [];
    for (let i = 0; i < missionRevisions.length && remaining > 0; i++) {
      const t = revisionToTask(missionRevisions[i], i);
      if (seen.has(t.cta.to + t.title)) continue;
      if (t.minutes > remaining && chosen.length >= 2) break;
      chosen.push(t); seen.add(t.cta.to + t.title); remaining -= t.minutes;
    }

    for (let i = 0; i < recList.length && remaining > 0; i++) {
      const t = recToTask(recList[i], i);
      if (seen.has(t.cta.to + t.title)) continue;
      if (t.minutes > remaining && chosen.length >= 3) break;
      chosen.push(t); seen.add(t.cta.to + t.title); remaining -= t.minutes;
    }

    // Always end with a short reflection / Raman check-in for standard+ missions.
    if (spec.minutes >= 60 && !chosen.some((c) => c.kind === "raman")) {
      chosen.push({
        id: "raman-checkin",
        kind: "raman",
        icon: ICON.raman,
        title: "Ask Raman to clarify one weak concept",
        reason: "A 5-minute mentor check-in cements everything you just practised.",
        benefit: "Turns today's practice into long-term understanding.",
        minutes: 5,
        difficulty: "easy",
        priority: 2,
        cta: { label: "Chat with Raman", to: "/ai/nova" },
      });
    }

    const withPacing = spec.minutes >= 60 ? withBreaks(chosen) : chosen;

    // Progress: use SIL "today minutes" against target as a soft proxy.
    const todayMin = sil?.performance?.study_time?.today_minutes ?? 0;
    const progressPct = targetMinutes > 0 ? Math.min(100, Math.round((todayMin / targetMinutes) * 100)) : 0;

    const totalMinutes = withPacing.reduce((s, t) => s + t.minutes, 0);
    const coachMessage = buildCoachMessage({
      weakTopics, strongTopics, readiness, streak,
      targetMin: totalMinutes, taskCount: withPacing.filter((t) => t.kind !== "break").length,
    });

    return {
      greeting: greetingFor(firstName),
      goalLine: buildGoalLine(weakTopics, readiness),
      coachMessage,
      totalMinutes,
      progressPct,
      completedCount: 0, // reserved — surfaced from learning_events in future slice
      tasks: withPacing,
      missionType: spec.key,
      readiness,
      streak,
      loading,
    };
  }, [si.data, si.isLoading, revision.data, revision.isLoading, recs.data, recs.isLoading, missionType]);
}
