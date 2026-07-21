// Ask Raman — Learning Coach Panel. Collapsible right-rail widget with
// today's goal, progress, streak, revision-due, weak/strong areas, ETA.
// Reads a CoachSnapshot; parent owns building it so the panel stays lazy.

import { useState } from "react";
import { Target, TrendingUp, Flame, RefreshCw, AlertTriangle, Sparkles, Clock, ChevronDown } from "lucide-react";
import type { CoachSnapshot } from "@/lib/ask-raman/coach";

type Props = {
  snapshot: CoachSnapshot;
  onRevise?: (title: string) => void;
  onWork?: (title: string) => void;
  defaultOpen?: boolean;
};

export function LearningCoachPanel({ snapshot, onRevise, onWork, defaultOpen = true }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const { goal, progress, streak, revisionDue, weakConcepts, strongConcepts, estMinutesLeft } = snapshot;

  return (
    <section
      aria-label="Learning coach"
      className="rounded-2xl border border-border/70 bg-card/80 overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
      >
        <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground inline-flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-brand" /> Learning coach
        </span>
        <ChevronDown className={`size-4 text-muted-foreground transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="px-3 pb-3 space-y-3">
          {/* Goal */}
          <Row icon={<Target className="size-3.5" />} label="Today's goal">
            <div className="text-[13px] font-medium leading-snug">{goal.title}</div>
            <p className="text-[11.5px] text-muted-foreground leading-snug">{goal.detail}</p>
          </Row>

          {/* Progress */}
          <Row icon={<TrendingUp className="size-3.5" />} label="Progress">
            <div className="h-1.5 rounded-full bg-muted overflow-hidden" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-brand transition-[width] duration-500" style={{ width: `${progress.percent}%` }} />
            </div>
            <p className="text-[11px] text-muted-foreground mt-1 tabular-nums">
              {progress.percent}% · {progress.concepts} concepts · {progress.artifacts} artifacts
            </p>
          </Row>

          {/* Streak + ETA */}
          <div className="grid grid-cols-2 gap-2">
            <MiniStat icon={<Flame className="size-3.5" />} label="Streak" value={`${streak.days}d`} hint={streak.today ? "Active today" : "Study to keep it"} />
            <MiniStat icon={<Clock className="size-3.5" />} label="Est. time" value={`${estMinutesLeft}m`} hint="To finish goal" />
          </div>

          {/* Revision due */}
          {revisionDue.length > 0 && (
            <Row icon={<RefreshCw className="size-3.5" />} label="Revision due">
              <ul className="space-y-1">
                {revisionDue.slice(0, 3).map((e) => (
                  <li key={e.id}>
                    <button
                      onClick={() => onRevise?.(e.title)}
                      className="w-full text-left text-[12px] px-2 py-1 rounded-md hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 truncate"
                    >{e.title}</button>
                  </li>
                ))}
              </ul>
            </Row>
          )}

          {/* Weak areas */}
          {weakConcepts.length > 0 && (
            <Row icon={<AlertTriangle className="size-3.5 text-amber-600" />} label="Weak areas">
              <ul className="space-y-1">
                {weakConcepts.slice(0, 3).map((e) => (
                  <li key={e.id}>
                    <button
                      onClick={() => onWork?.(e.title)}
                      className="w-full text-left text-[12px] px-2 py-1 rounded-md bg-amber-50 text-amber-800 hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 truncate"
                    >{e.title}</button>
                  </li>
                ))}
              </ul>
            </Row>
          )}

          {/* Strong areas */}
          {strongConcepts.length > 0 && (
            <Row icon={<Sparkles className="size-3.5 text-emerald-600" />} label="Strong areas">
              <div className="flex flex-wrap gap-1">
                {strongConcepts.slice(0, 4).map((e) => (
                  <span key={e.id} className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 truncate max-w-[9rem]">{e.title}</span>
                ))}
              </div>
            </Row>
          )}
        </div>
      )}
    </section>
  );
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10.5px] font-semibold uppercase tracking-widest text-muted-foreground inline-flex items-center gap-1 mb-1">
        {icon} {label}
      </div>
      {children}
    </div>
  );
}

function MiniStat({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-background/60 px-2.5 py-2">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground inline-flex items-center gap-1">{icon} {label}</div>
      <div className="text-base font-semibold tabular-nums leading-tight">{value}</div>
      {hint && <div className="text-[10.5px] text-muted-foreground leading-tight">{hint}</div>}
    </div>
  );
}
