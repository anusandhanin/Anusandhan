/**
 * Pre-exam intelligence card injected into PreflightScreen. Reads
 * ExamMemory and derives predictions with `predictForMock`. Nothing is
 * fabricated — a fresh account shows a "bootstrap" tier honestly.
 */

import { useMemo } from "react";
import { Sparkles, Target, TrendingUp, Clock, Layers, Gauge, Brain } from "lucide-react";
import type { MockTest } from "@/lib/mock-tests";
import { readExamMemory } from "@/lib/mock-tests/exam-memory";
import { predictForMock, type PredictionConfidence } from "@/lib/mock-tests/exam-prediction";

const tierLabel: Record<PredictionConfidence, string> = {
  bootstrap: "Bootstrap estimate",
  learning: "Learning your patterns",
  confident: "Personalised",
};

const tierTone: Record<PredictionConfidence, string> = {
  bootstrap: "text-slate-500",
  learning: "text-blue-600 dark:text-blue-300",
  confident: "text-emerald-700 dark:text-emerald-300",
};

export function PreExamIntelligence({ test }: { test: MockTest }) {
  const memory = useMemo(() => readExamMemory(), []);
  const prediction = useMemo(() => predictForMock(test, memory), [test, memory]);

  return (
    <div className="rounded-3xl border border-border bg-card p-5 md:p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          <Brain className="size-3.5" /> Exam intelligence
        </div>
        <div className={`text-[11px] font-semibold ${tierTone[prediction.confidence]}`}>
          {tierLabel[prediction.confidence]}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <PredictTile icon={Target} label="Predicted score" value={`${prediction.predictedScorePoints}`} sub={`${prediction.predictedScorePct}% · of ${test.questions.reduce((s, q) => s + (q.marks || 0), 0)}`} />
        <PredictTile icon={TrendingUp} label="Percentile" value={`${prediction.predictedPercentile}`} sub="Est. rank vs peers" />
        <PredictTile icon={Sparkles} label="Readiness" value={`${prediction.readinessPct}%`} sub={prediction.readinessPct >= 70 ? "Ready to attempt" : prediction.readinessPct >= 45 ? "Warm up briefly" : "Consider a lighter session"} accent />
        <PredictTile icon={Clock} label="Suggested duration" value={`${prediction.recommendedDurationMin}m`} sub={`~${Math.round((prediction.recommendedDurationMin * 60) / Math.max(1, test.questions.length))}s / Q`} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MetaLine icon={Layers} label="Next mock difficulty" value={prediction.recommendedDifficulty} />
        <MetaLine icon={Gauge} label="Ideal length" value={`${prediction.recommendedQuestionCount} questions`} />
        <MetaLine icon={Target} label="Suggested focus" value={prediction.recommendedPresetHint ?? "Broad coverage"} />
      </div>

      {prediction.basis.length > 0 && (
        <div className="mt-4 pt-4 border-t border-border">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">Based on</div>
          <ul className="text-xs text-muted-foreground space-y-1">
            {prediction.basis.map((b) => (
              <li key={b} className="flex gap-1.5"><span className="text-slate-400">•</span>{b}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function PredictTile({
  icon: Icon, label, value, sub, accent,
}: { icon: any; label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl border p-3.5 ${accent ? "border-emerald-200/70 bg-emerald-50/40 dark:border-emerald-900/40 dark:bg-emerald-950/20" : "border-border bg-background/40"}`}>
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        <Icon className="size-3" /> {label}
      </div>
      <div className="mt-1 text-2xl font-bold tabular-nums tracking-tight">{value}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>
    </div>
  );
}

function MetaLine({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <Icon className="size-3.5 text-muted-foreground" />
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-semibold truncate">{value}</span>
    </div>
  );
}
