// Actionable Insights — replaces generic "cards" with 2-4 concrete,
// student-readable observations, each linking to ONE meaningful action.
//
// Everything here is derived from data already in the shared learning
// context (learner_stats, mistakes, mission, recommendations, quiz history).
// We never invent numbers.

import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle, TrendingUp, Sparkles, RefreshCw, ArrowRight, Target,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type {
  LearnerStats, DailyMission, Recommendations, MissionTask,
} from "@/lib/learning-engine";

type Insight = {
  id: string;
  tone: "warn" | "positive" | "info";
  icon: LucideIcon;
  label: string;
  to: string;
  cta: string;
};

function toneClasses(tone: Insight["tone"]) {
  switch (tone) {
    case "warn":
      return "border-amber-200/60 bg-amber-50/60 dark:border-amber-800/40 dark:bg-amber-950/20 text-amber-900 dark:text-amber-100";
    case "positive":
      return "border-emerald-200/60 bg-emerald-50/60 dark:border-emerald-800/40 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-100";
    default:
      return "border-border/60 bg-card";
  }
}

export function ActionableInsights({
  stats, mission, recommendations, weeklyQ, weeklyAcc,
}: {
  stats: LearnerStats | null;
  mission: DailyMission | null;
  recommendations: Recommendations | null;
  weeklyQ: number;
  weeklyAcc: number;
}) {
  const insights = useMemo<Insight[]>(() => {
    const out: Insight[] = [];

    // 1. One quiz away from mastering focus topic
    const tasks: MissionTask[] = (mission?.tasks as unknown as MissionTask[]) ?? [];
    const doneCount = tasks.filter((t) => t.done).length;
    if (mission && tasks.length && doneCount === tasks.length - 1) {
      const remaining = tasks.find((t) => !t.done);
      if (remaining) {
        out.push({
          id: "one-away",
          tone: "positive",
          icon: Sparkles,
          label: `You're one step away from finishing today's mission — just ${remaining.label.toLowerCase()}.`,
          to: "/dashboard",
          cta: "Finish mission",
        });
      }
    }

    // 2. Weak topic hasn't been revised recently
    const weak = (stats?.weak_topics as string[] | null) ?? [];
    if (weak.length) {
      out.push({
        id: "weak-topic",
        tone: "warn",
        icon: AlertTriangle,
        label: `${weak[0]} still feels shaky — a short revision will lock it in.`,
        to: "/ai/smart-flashcards",
        cta: "Revise now",
      });
    }

    // 3. Weekly momentum
    if (weeklyQ >= 5) {
      const momentum = Number(stats?.learning_momentum ?? 0);
      const pct = Math.round(momentum * 100);
      out.push({
        id: "momentum",
        tone: "positive",
        icon: TrendingUp,
        label: `You've answered ${weeklyQ} questions this week at ${weeklyAcc}% accuracy — momentum is at ${pct}%.`,
        to: "/analytics",
        cta: "See progress",
      });
    }

    // 4. Revision due
    const flash = recommendations?.recommended_flashcards;
    if (flash?.due && flash.due > 0) {
      out.push({
        id: "revision-due",
        tone: "info",
        icon: RefreshCw,
        label: `${flash.due} flashcard${flash.due === 1 ? "" : "s"} are due for review today.`,
        to: "/ai/smart-flashcards",
        cta: "Start review",
      });
    }

    // 5. Fallback recommendation
    if (!out.length && stats?.recommended_next_topic) {
      out.push({
        id: "next-topic",
        tone: "info",
        icon: Target,
        label: `Raman suggests focusing on ${stats.recommended_next_topic} next.`,
        to: "/ai/tutor",
        cta: "Start topic",
      });
    }

    return out.slice(0, 3);
  }, [stats, mission, recommendations, weeklyQ, weeklyAcc]);

  if (!insights.length) return null;

  return (
    <section aria-label="AI recommendations" className="space-y-2">
      <div className="flex items-center gap-2">
        <Sparkles className="size-3.5 text-muted-foreground" aria-hidden />
        <h3 className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
          For you
        </h3>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {insights.map((i) => (
          <li key={i.id}>
            <Link
              to={i.to}
              className={
                "group flex flex-col h-full rounded-2xl border p-4 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring hover:border-foreground/40 " +
                toneClasses(i.tone)
              }
            >
              <i.icon className="size-4 mb-2 opacity-80" aria-hidden />
              <p className="text-sm leading-snug text-balance">{i.label}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold opacity-80 group-hover:opacity-100">
                {i.cta} <ArrowRight className="size-3" aria-hidden />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
