// Visual, intelligent syllabus for the Exam Hub Workspace.
// Every syllabus item shows its live status pill, an optional mastery bar,
// and deep-links into the corresponding Classroom chapter — resuming the
// student's last stage when we know it.

import { Link } from "@tanstack/react-router";
import { ArrowRight, ListChecks } from "lucide-react";
import { useStudentIntelligence } from "@/lib/student-intelligence";
import {
  computeSyllabusProgress, summarizeSyllabus, STATUS_META,
  type SyllabusStatus,
} from "@/lib/syllabus-progress";
import { cn } from "@/lib/utils";

export function SyllabusIntelligenceView({ items }: { items: string[] }) {
  const { data: si } = useStudentIntelligence();
  const summary = summarizeSyllabus(items, si);

  return (
    <div className="rounded-3xl bg-card border border-border/70 p-6">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
        <ListChecks className="size-3.5 text-primary" /> Syllabus Progress
      </div>

      {/* Overall completion */}
      <div className="mt-4 grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <div className="text-xs text-muted-foreground">Syllabus completion</div>
          <div className="mt-1 h-2 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-blue-500 transition-all"
              style={{ width: `${summary.completionPct}%` }}
            />
          </div>
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold tabular-nums leading-none">{summary.completionPct}%</div>
          <div className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground mt-1">complete</div>
        </div>
      </div>

      {/* Status distribution */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2">
        <StatusChip label="Mastered"    n={summary.mastered}     status="mastered" />
        <StatusChip label="Practicing"  n={summary.practicing}   status="practicing" />
        <StatusChip label="Learning"    n={summary.learning}     status="learning" />
        <StatusChip label="Revision"    n={summary.revisionDue}  status="revision_due" />
        <StatusChip label="Not started" n={summary.notStarted}   status="not_started" />
      </div>

      {/* Items */}
      <ul className="mt-6 space-y-2">
        {items.map((item) => {
          const p = computeSyllabusProgress(item, si);
          const meta = STATUS_META[p.status];
          const masteryPct = p.mastery != null ? Math.round(p.mastery * 100) : null;
          return (
            <li key={item}>
              <Link
                to="/classroom/$chapter"
                params={{ chapter: p.deepLink.slug }}
                search={{ stage: p.deepLink.stage } as any}
                className="group flex items-start justify-between gap-3 rounded-2xl border border-border/60 bg-card px-4 py-3 hover:border-primary/40 hover:bg-muted/40 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={cn("text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full", meta.ring)}>
                      {meta.emoji} {meta.label}
                    </span>
                    {masteryPct != null && (
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {masteryPct}% mastery
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 text-sm text-foreground leading-snug">{item}</div>
                  {masteryPct != null && (
                    <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className={cn("h-full transition-all", masteryBarClass(p.status))}
                        style={{ width: `${masteryPct}%` }}
                      />
                    </div>
                  )}
                </div>
                <div className="shrink-0 flex items-center gap-1 text-xs font-semibold text-primary opacity-70 group-hover:opacity-100">
                  Open <ArrowRight className="size-3.5" />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StatusChip({ label, n, status }: { label: string; n: number; status: SyllabusStatus }) {
  const meta = STATUS_META[status];
  return (
    <div className={cn("rounded-xl px-3 py-2 border border-border/60", n > 0 ? meta.ring : "bg-muted/30 text-muted-foreground")}>
      <div className="text-lg font-bold tabular-nums leading-none">{n}</div>
      <div className="text-[10px] uppercase tracking-widest font-bold mt-1">
        {meta.emoji} {label}
      </div>
    </div>
  );
}

function masteryBarClass(status: SyllabusStatus): string {
  switch (status) {
    case "mastered":     return "bg-emerald-500";
    case "practicing":   return "bg-amber-500";
    case "learning":     return "bg-blue-500";
    case "revision_due": return "bg-orange-500";
    default:             return "bg-muted-foreground/40";
  }
}
