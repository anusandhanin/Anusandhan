/**
 * Post-exam "what the mentor learned" card. Rendered below the existing
 * ResultsReport. Compares the ExamMemory snapshot before and after this
 * attempt so the student can see the mentor evolve.
 */

import { useMemo } from "react";
import { Brain, TrendingUp, TrendingDown, CheckCircle2, AlertTriangle, Flame } from "lucide-react";
import type { ExamMemory, ExamMemoryDiff } from "@/lib/mock-tests/exam-memory";

export function MentorUpdateCard({
  before, after, diff,
}: {
  before: ExamMemory;
  after: ExamMemory;
  diff: ExamMemoryDiff;
}) {
  const lines = useMemo(() => {
    const out: { icon: any; tone: string; text: string }[] = [];
    if (diff.resolvedFrequentlyWrong.length > 0) {
      out.push({
        icon: CheckCircle2, tone: "text-emerald-600 dark:text-emerald-300",
        text: `Cleared from weak list: ${diff.resolvedFrequentlyWrong.slice(0, 3).join(", ")}.`,
      });
    }
    if (diff.newFrequentlyWrong.length > 0) {
      out.push({
        icon: AlertTriangle, tone: "text-amber-600 dark:text-amber-300",
        text: `New attention needed: ${diff.newFrequentlyWrong.slice(0, 3).join(", ")}.`,
      });
    }
    if (diff.newStrongSubjects.length > 0) {
      out.push({
        icon: TrendingUp, tone: "text-blue-600 dark:text-blue-300",
        text: `Now among your strongest: ${diff.newStrongSubjects.join(", ")}.`,
      });
    }
    if (diff.preferredDifficultyChanged) {
      out.push({
        icon: Brain, tone: "text-slate-700 dark:text-slate-200",
        text: `Preferred difficulty updated: ${diff.preferredDifficultyChanged.from} → ${diff.preferredDifficultyChanged.to}.`,
      });
    }
    if (diff.accuracyTrendDelta !== 0) {
      const up = diff.accuracyTrendDelta > 0;
      out.push({
        icon: up ? TrendingUp : TrendingDown,
        tone: up ? "text-emerald-600 dark:text-emerald-300" : "text-rose-600 dark:text-rose-300",
        text: `7-day trend ${up ? "improved" : "dipped"} by ${Math.abs(diff.accuracyTrendDelta)}pp.`,
      });
    }
    if (diff.streakDelta > 0) {
      out.push({
        icon: Flame, tone: "text-orange-600 dark:text-orange-300",
        text: `Streak day added — ${after.streakDays} distinct study days this month.`,
      });
    }
    if (out.length === 0) {
      out.push({
        icon: Brain, tone: "text-muted-foreground",
        text: "Memory updated — I'll fold this attempt into future recommendations.",
      });
    }
    return out;
  }, [diff, after.streakDays]);

  return (
    <section className="rounded-3xl border border-border bg-card p-5 md:p-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Mentor memory</div>
          <h3 className="font-heading text-lg font-semibold mt-1">What I learned about you</h3>
        </div>
        <div className="text-right text-xs text-muted-foreground tabular-nums">
          <div>{after.totalMocks} mocks · {after.totalQuestions} Qs seen</div>
          <div>Avg pace {after.avgSecPerQ}s / Q</div>
        </div>
      </header>

      <ul className="mt-4 space-y-2.5">
        {lines.map((l, i) => (
          <li key={i} className="flex gap-2.5 items-start text-sm">
            <l.icon className={`size-4 mt-0.5 ${l.tone}`} />
            <span className="text-foreground/90">{l.text}</span>
          </li>
        ))}
      </ul>

      {after.frequentlyWrongConcepts.length > 0 && (
        <div className="mt-4 pt-4 border-t border-border">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-2">Live watchlist</div>
          <div className="flex flex-wrap gap-1.5">
            {after.frequentlyWrongConcepts.map((c) => (
              <span key={c} className="text-xs px-2 py-1 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200">{c}</span>
            ))}
          </div>
        </div>
      )}

      {before.totalMocks === 0 && (
        <p className="mt-4 text-[11px] text-muted-foreground">
          First attempt logged. Predictions will grow more specific from here.
        </p>
      )}
    </section>
  );
}
