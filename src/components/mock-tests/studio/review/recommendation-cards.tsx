import { CheckCircle2, AlertTriangle, Timer, ListChecks } from "lucide-react";
import type { MockInsight } from "./insight-engine";

export function StrengthsCard({ insight }: { insight: MockInsight }) {
  if (insight.strengths.length === 0) return null;
  return (
    <section aria-labelledby="strengths-heading" className="rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-3">
        <CheckCircle2 className="size-4 text-emerald-500" aria-hidden />
        <h3 id="strengths-heading" className="font-heading text-sm font-semibold tracking-tight">Strengths</h3>
      </div>
      <ul className="space-y-2">
        {insight.strengths.map((s) => (
          <li key={s.key} className="flex items-center justify-between text-sm">
            <span className="truncate pr-2">{s.key}</span>
            <span className="text-xs text-muted-foreground">
              {s.accuracy}% · {s.confidence} conf.
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function WeaknessesCard({
  insight,
  onPractice,
}: {
  insight: MockInsight;
  onPractice?: (topic: string) => void;
}) {
  if (insight.weaknesses.length === 0) return null;
  return (
    <section aria-labelledby="weak-heading" className="rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-3">
        <AlertTriangle className="size-4 text-amber-500" aria-hidden />
        <h3 id="weak-heading" className="font-heading text-sm font-semibold tracking-tight">Weak areas</h3>
      </div>
      <ul className="space-y-2">
        {insight.weaknesses.map((w) => (
          <li key={w.key} className="flex items-center justify-between gap-3 text-sm">
            <div className="min-w-0">
              <div className="truncate font-medium">{w.key}</div>
              <div className="text-xs text-muted-foreground">
                {w.accuracy}% · severity {w.severity} · priority {w.practicePriority}
              </div>
            </div>
            {onPractice && (
              <button
                type="button"
                onClick={() => onPractice(w.key)}
                className="text-xs font-semibold rounded-lg border border-border px-2.5 py-1 hover:bg-muted transition"
              >
                Practice
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MistakeBreakdownCard({ insight }: { insight: MockInsight }) {
  if (insight.mistakes.length === 0) return null;
  return (
    <section aria-labelledby="mistakes-heading" className="rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-3">
        <ListChecks className="size-4 text-rose-500" aria-hidden />
        <h3 id="mistakes-heading" className="font-heading text-sm font-semibold tracking-tight">Mistake breakdown</h3>
      </div>
      <ul className="space-y-2">
        {insight.mistakes.map((m) => (
          <li key={m.category} className="text-sm">
            <div className="flex items-center justify-between mb-1">
              <span>{m.label}</span>
              <span className="text-xs text-muted-foreground">{m.count} · {Math.round(m.share * 100)}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-muted overflow-hidden" aria-hidden>
              <div className="h-full bg-rose-500/70" style={{ width: `${Math.round(m.share * 100)}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TimeCard({ insight }: { insight: MockInsight }) {
  const t = insight.time;
  return (
    <section aria-labelledby="time-heading" className="rounded-3xl border border-border bg-card p-5">
      <div className="flex items-center gap-2 mb-3">
        <Timer className="size-4 text-indigo-500" aria-hidden />
        <h3 id="time-heading" className="font-heading text-sm font-semibold tracking-tight">Time management</h3>
      </div>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <div className="text-xs text-muted-foreground">Pacing score</div>
          <div className="font-semibold">{t.pacingScore}/100</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Avg / question</div>
          <div className="font-semibold">{t.avgSecPerQ}s</div>
        </div>
        {t.slowSections[0] && (
          <div>
            <div className="text-xs text-muted-foreground">Slow section</div>
            <div className="font-semibold truncate">{t.slowSections[0]}</div>
          </div>
        )}
        {t.rushedSections[0] && (
          <div>
            <div className="text-xs text-muted-foreground">Rushed section</div>
            <div className="font-semibold truncate">{t.rushedSections[0]}</div>
          </div>
        )}
      </div>
    </section>
  );
}

export function RevisionPlanCard({ insight }: { insight: MockInsight }) {
  if (insight.revisionPlan.length === 0) return null;
  return (
    <section aria-labelledby="plan-heading" className="rounded-3xl border border-border bg-card p-5">
      <h3 id="plan-heading" className="font-heading text-sm font-semibold tracking-tight mb-3">Revision plan</h3>
      <ol className="space-y-2">
        {insight.revisionPlan.map((p) => (
          <li key={p.order} className="flex gap-3 text-sm">
            <span className="shrink-0 inline-flex size-6 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-600 text-xs font-semibold">
              {p.order}
            </span>
            <div>
              <div className="font-medium">{p.key}</div>
              <div className="text-xs text-muted-foreground">{p.reason}</div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
