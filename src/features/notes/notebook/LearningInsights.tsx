import type { NotebookIndex } from "./derive";
import { insightsFor } from "./derive";
import { TrendingUp, Award, Clock, Flame, Target, Compass } from "lucide-react";

export function LearningInsights({ idx }: { idx: NotebookIndex }) {
  const i = insightsFor(idx);
  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-violet-100 bg-gradient-to-br from-violet-50/60 via-white to-white p-6">
        <div className="text-xs uppercase tracking-[0.14em] text-canvas-ink/50">Learning insights</div>
        <h2 className="mt-1 text-2xl font-semibold text-canvas-ink">How your knowledge is growing</h2>
        <p className="mt-2 max-w-2xl text-sm text-canvas-ink/70">
          A calm, honest read on retention, coverage and consistency. Everything is derived from the notes you already write —
          no extra tracking.
        </p>
      </section>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Kpi icon={TrendingUp} label="Avg. mastery"     value={`${i.averages.mastery}%`}   tint="bg-emerald-50" ink="text-emerald-700" />
        <Kpi icon={Award}      label="Retention"        value={`${i.averages.readingProgress}%`} tint="bg-sky-50"      ink="text-sky-700" />
        <Kpi icon={Clock}      label="Reading time"     value={`${i.totals.readingMinutes}m`} tint="bg-amber-50" ink="text-amber-700" />
        <Kpi icon={Flame}      label="Consistency"      value={`${i.consistency}%`}         tint="bg-rose-50"     ink="text-rose-700" />
        <Kpi icon={Target}     label="Concept coverage" value={`${i.totals.concepts}`}      tint="bg-violet-50"   ink="text-violet-700" />
        <Kpi icon={Compass}    label="Study velocity"   value={`${i.velocity}/wk`}          tint="bg-teal-50"     ink="text-teal-700" />
        <Kpi icon={Award}      label="Strongest"        value={i.strongest ?? "—"}          tint="bg-emerald-50"  ink="text-emerald-700" />
        <Kpi icon={TrendingUp} label="Needs work"       value={i.weakest ?? "—"}            tint="bg-orange-50"   ink="text-orange-700" />
      </div>

      <section className="rounded-2xl border border-canvas-line bg-white p-5">
        <div className="text-sm font-semibold text-canvas-ink mb-3">Mastery by subject</div>
        <div className="space-y-2">
          {i.bySubject.map((s) => (
            <div key={s.subject}>
              <div className="flex items-center justify-between text-xs text-canvas-ink/70">
                <span className="font-medium text-canvas-ink">{s.subject}</span>
                <span className="tabular-nums">{s.mastery}%</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-canvas-cream overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600" style={{ width: `${s.mastery}%` }} />
              </div>
              <div className="mt-0.5 text-[11px] text-canvas-ink/50">{s.notes} notes · {s.concepts} concepts</div>
            </div>
          ))}
          {i.bySubject.length === 0 && <div className="text-xs text-canvas-ink/50">Add a few notes to see mastery break down by subject.</div>}
        </div>
      </section>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tint, ink }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; tint: string; ink: string }) {
  return (
    <div className="rounded-2xl border border-canvas-line bg-white p-4">
      <span className={`inline-flex items-center justify-center size-9 rounded-xl ${tint} ${ink} mb-3`}><Icon className="size-4" /></span>
      <div className="text-2xl font-semibold text-canvas-ink tabular-nums truncate">{value}</div>
      <div className="text-[11px] uppercase tracking-wide text-canvas-ink/50">{label}</div>
    </div>
  );
}
