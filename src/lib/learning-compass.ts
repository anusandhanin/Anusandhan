/**
 * Learning Compass — shared recommendation engine facade.
 *
 * Single source of truth for "what should the student do next?" surfaced
 * across every workspace. Purely additive: composes the existing
 * Student Learning Intelligence Engine (SLIE) hook — no new queries, no
 * duplicated computation, no new state.
 *
 * All variants of <LearningCompass /> and every smart chip / hero /
 * dock read from `useLearningCompass()`.
 */

import { useMemo } from "react";
import {
  BookOpen,
  Brain,
  Flame,
  GraduationCap,
  Layers,
  Lightbulb,
  ListChecks,
  NotebookPen,
  RefreshCw,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import {
  useStudentLearningIntelligence,
  STUDENT_LEARNING_INTELLIGENCE_KEY,
} from "@/lib/student-learning-intelligence";
import type {
  AdaptiveRecommendation,
  StudentLearningIntelligence,
} from "@/lib/student-learning-intelligence.functions";

export const LEARNING_COMPASS_KEY = STUDENT_LEARNING_INTELLIGENCE_KEY;

export type CompassActionKind = AdaptiveRecommendation["kind"];

export type CompassAction = {
  id: string;
  kind: CompassActionKind;
  title: string;
  reason: string;
  priority: number; // 1..5
  impact: number; // 0..1
  icon: LucideIcon;
  href: string;
  tone: "primary" | "warm" | "cool" | "muted";
  chipLabel: string;
  estMinutes?: number;
};

export type DayPhase = "morning" | "afternoon" | "evening" | "night";

export type CompassSnapshot = {
  loading: boolean;
  ready: boolean;
  data: StudentLearningIntelligence | null;
  phase: DayPhase;
  headline: string;
  subline: string;
  primary: CompassAction | null;
  actions: CompassAction[];
  momentum: "gaining" | "steady" | "slipping";
  readiness: number; // 0..100
  readinessDelta: number;
  streak: number;
  todayMinutes: number;
  targetMinutes: number;
  weakCount: number;
  dueCount: number;
  prediction: {
    projectedReadiness: number;
    scoreLow: number;
    scoreHigh: number;
    rationale: string;
  } | null;
  empty: {
    title: string;
    body: string;
  };
};

const KIND_META: Record<CompassActionKind, {
  icon: LucideIcon;
  chip: string;
  href: string;
  tone: CompassAction["tone"];
}> = {
  revise_topic:      { icon: RefreshCw,   chip: "Revise",   href: "/revision",    tone: "warm" },
  practice_pyq:      { icon: Target,      chip: "Practice", href: "/practice",    tone: "primary" },
  take_mock:         { icon: GraduationCap, chip: "Mock",   href: "/mock-tests",  tone: "primary" },
  review_flashcards: { icon: Layers,      chip: "Review",   href: "/flashcards",  tone: "cool" },
  study_chapter:    { icon: BookOpen,    chip: "Continue", href: "/classroom",   tone: "primary" },
  watch_lecture:    { icon: Sparkles,    chip: "Watch",    href: "/classroom",   tone: "cool" },
  read_notes:       { icon: NotebookPen, chip: "Notes",    href: "/notes",       tone: "muted" },
  ai_conversation:  { icon: Brain,       chip: "Ask Raman",href: "/raman",       tone: "primary" },
  current_affairs:  { icon: Lightbulb,   chip: "Explore",  href: "/current-affairs", tone: "cool" },
  notification:     { icon: ListChecks,  chip: "Review",   href: "/dashboard",   tone: "muted" },
};

function phaseFromHour(h: number): DayPhase {
  if (h < 5) return "night";
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  if (h < 21) return "evening";
  return "night";
}

function headlineFor(phase: DayPhase, primary: CompassAction | null, momentum: string): { headline: string; subline: string } {
  if (!primary) {
    return {
      headline: "You're on track",
      subline: momentum === "gaining" ? "Momentum is climbing — enjoy the flow." : "Take a mindful pause or explore something new.",
    };
  }
  const phraseByPhase: Record<DayPhase, string> = {
    morning: "Start strong",
    afternoon: "Keep the momentum",
    evening: "Consolidate today",
    night: "Wind down with review",
  };
  return {
    headline: `${phraseByPhase[phase]} — ${primary.chipLabel.toLowerCase()}`,
    subline: primary.reason,
  };
}

function toAction(r: AdaptiveRecommendation): CompassAction {
  const meta = KIND_META[r.kind] ?? KIND_META.study_chapter;
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    reason: r.reason,
    priority: r.priority,
    impact: r.expected_impact,
    icon: meta.icon,
    href: meta.href,
    tone: meta.tone,
    chipLabel: meta.chip,
    estMinutes: typeof r.meta?.est_minutes === "number" ? (r.meta.est_minutes as number) : undefined,
  };
}

export function buildCompassSnapshot(
  data: StudentLearningIntelligence | null | undefined,
  loading: boolean,
): CompassSnapshot {
  const phase = phaseFromHour(new Date().getHours());
  if (!data) {
    return {
      loading, ready: false, data: null, phase,
      headline: loading ? "Reading your learning state…" : "Your compass is warming up",
      subline: loading ? "" : "Complete a study action to unlock guidance.",
      primary: null, actions: [], momentum: "steady",
      readiness: 0, readinessDelta: 0, streak: 0, todayMinutes: 0, targetMinutes: 40,
      weakCount: 0, dueCount: 0, prediction: null,
      empty: { title: "Nothing urgent right now", body: "Explore a new concept or take a short break." },
    };
  }
  const actions = (data.recommendations ?? []).map(toAction);
  const primary = actions[0] ?? null;
  const { headline, subline } = headlineFor(phase, primary, data.daily.learning_momentum);
  const readiness = data.readiness.score ?? 0;
  const delta = data.readiness.delta_7d ?? 0;
  const projected = Math.max(0, Math.min(100, Math.round(readiness + delta * 1.5)));
  const scoreMid = Math.round(projected * 0.9);
  return {
    loading: false, ready: true, data, phase,
    headline, subline,
    primary, actions,
    momentum: data.daily.learning_momentum,
    readiness, readinessDelta: delta,
    streak: data.daily.streak_current,
    todayMinutes: data.daily.today_minutes,
    targetMinutes: Math.max(20, data.daily.avg_focus_minutes || 40),
    weakCount: data.knowledge_graph.weak.length,
    dueCount: data.knowledge_graph.due_for_review.length,
    prediction: {
      projectedReadiness: projected,
      scoreLow: Math.max(0, scoreMid - 5),
      scoreHigh: Math.min(100, scoreMid + 5),
      rationale: data.readiness.narrative,
    },
    empty: {
      title: "Everything is on track",
      body: data.daily.burnout_risk === "high"
        ? "Take a genuine break — your focus needs rest."
        : "Explore a new concept or review today's wins.",
    },
  };
}

export function useLearningCompass(): CompassSnapshot {
  const q = useStudentLearningIntelligence();
  return useMemo(
    () => buildCompassSnapshot(q.data, q.isLoading),
    [q.data, q.isLoading],
  );
}

/** Smart chips: small contextual quick-actions across the app. */
export function useSmartChips(limit = 4): CompassAction[] {
  const s = useLearningCompass();
  return useMemo(() => s.actions.slice(0, limit), [s.actions, limit]);
}

export const TONE_CLASSES: Record<CompassAction["tone"], { bg: string; text: string; ring: string }> = {
  primary: { bg: "bg-primary/10", text: "text-primary", ring: "ring-primary/20" },
  warm:    { bg: "bg-amber-500/10", text: "text-amber-600 dark:text-amber-400", ring: "ring-amber-500/20" },
  cool:    { bg: "bg-sky-500/10", text: "text-sky-600 dark:text-sky-400", ring: "ring-sky-500/20" },
  muted:   { bg: "bg-muted", text: "text-muted-foreground", ring: "ring-border" },
};

export const MOMENTUM_ICON: Record<CompassSnapshot["momentum"], LucideIcon> = {
  gaining: TrendingUp,
  steady: Timer,
  slipping: Flame,
};
