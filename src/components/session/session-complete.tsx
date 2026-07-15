/**
 * SessionComplete — rich reward card. Not "Great job".
 */
import { Trophy, Clock, Target, Sparkles, TrendingUp, Brain } from "lucide-react";
import type { NextAction, SessionState } from "@/lib/session/types";
import { rollingAccuracy, confidenceIllusion } from "@/lib/session/adaptive";
import { strongestConcept, weakestConcept } from "@/lib/session/mistake-intelligence";
import { estimateRetention } from "@/lib/session/retention";
import { NextActionCard } from "./next-action-card";
import { ConfidenceInsights } from "./confidence-insights";
import { SessionExport } from "./session-export";
import { SmartNextActions } from "@/components/learning/smart-next-actions";
import { cn } from "@/lib/utils";

interface Props {
  state: SessionState;
  nextAction: NextAction | null;
  onNextAction?: (a: NextAction) => void;
  className?: string;
}

export function SessionComplete({ state, nextAction, onNextAction, className }: Props) {
  const total = state.answers.length;
  const acc = rollingAccuracy(state.answers, total || 1);
  const illusion = confidenceIllusion(state.answers);
  const strongest = strongestConcept(state.answers);
  const weakest = weakestConcept(state.answers);
  const minutes = Math.max(1, Math.round((Date.now() - state.startedAt) / 60000));
  const retention = estimateRetention(state.answers);

  return (
    <div className={cn("space-y-4 animate-fade-in", className)}>
      <div className="rounded-2xl border bg-card p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Trophy className="h-6 w-6 text-amber-500" aria-hidden />
            <div>
              <div className="text-lg font-semibold">Session complete</div>
              <div className="text-xs text-muted-foreground">{state.scope.label}</div>
            </div>
          </div>
          <SessionExport state={state} />
        </div>

        <dl className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
          <Stat icon={<Clock className="h-4 w-4" />} label="Time" value={`${minutes} min`} />
          <Stat icon={<Target className="h-4 w-4" />} label="Answered" value={String(total)} />
          <Stat icon={<TrendingUp className="h-4 w-4" />} label="Accuracy" value={`${acc}%`} />
          <Stat icon={<Sparkles className="h-4 w-4" />} label="XP" value={`+${state.xp}`} />
          <Stat icon={<Brain className="h-4 w-4" />} label="Confidence match" value={`${Math.max(0, 100 - illusion)}%`} />
          <Stat icon={<TrendingUp className="h-4 w-4" />} label="Est. retention (30d)" value={`${retention.long}%`} />
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">{retention.headline}</p>

        {(strongest || weakest) && (
          <div className="mt-5 grid gap-2 sm:grid-cols-2 text-sm">
            {strongest && <Callout tone="pos" label="Strongest">{humanize(strongest)}</Callout>}
            {weakest && <Callout tone="neg" label="Weakest">{humanize(weakest)}</Callout>}
          </div>
        )}
      </div>

      <ConfidenceInsights answers={state.answers} />

      {nextAction && (
        <NextActionCard action={nextAction} onTake={onNextAction} />
      )}

      <SmartNextActions heading="Based on this session, here are ways to strengthen your understanding" />
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        {icon}<span>{label}</span>
      </div>
      <div className="mt-1 text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function Callout({ tone, label, children }: { tone: "pos" | "neg"; label: string; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-lg border p-3", tone === "pos" ? "bg-emerald-500/5 border-emerald-500/30" : "bg-rose-500/5 border-rose-500/30")}>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-sm font-medium">{children}</div>
    </div>
  );
}

function humanize(k: string) {
  return k.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
