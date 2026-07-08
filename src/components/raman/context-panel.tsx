// Rich "Raman knows" context panel — makes it obvious to students why
// Raman is answering the way it is. Reused inside Tutor and Mentor.
import { useRamanContext } from "@/lib/raman-context";
import {
  GraduationCap, BookOpen, Flame, TrendingDown, TrendingUp,
  Target, Clock, Sparkles,
} from "lucide-react";

export function RamanContextPanel({ compact = false }: { compact?: boolean }) {
  const { exam, chapter, si } = useRamanContext();
  const perf = si?.performance;
  const weak = si?.mastery?.weak?.[0];
  const strong = si?.mastery?.strong?.[0];
  const dueToday = si?.revision?.due_today?.length ?? 0;
  const overdue = si?.revision?.overdue?.length ?? 0;
  const readiness = perf?.exam_readiness ? Math.round(perf.exam_readiness) : null;
  const streak = perf?.streak?.current ?? 0;
  const topRec = si?.recommendations?.[0];

  const chips: Array<{ icon: React.ComponentType<{ className?: string }>; label: string; tone: string }> = [];
  if (exam) chips.push({ icon: GraduationCap, label: exam.short_name ?? exam.name, tone: "bg-primary/10 text-primary" });
  if (chapter?.label) chips.push({ icon: BookOpen, label: chapter.label, tone: "bg-muted text-foreground/80" });
  if (readiness !== null) chips.push({ icon: Target, label: `Readiness ${readiness}%`, tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" });
  if (streak > 0) chips.push({ icon: Flame, label: `${streak}-day streak`, tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400" });
  if (weak) chips.push({ icon: TrendingDown, label: `Weak: ${weak.title ?? weak.subject ?? "topic"}`, tone: "bg-rose-500/10 text-rose-600 dark:text-rose-400" });
  if (strong && !compact) chips.push({ icon: TrendingUp, label: `Strong: ${strong.title ?? strong.subject ?? "topic"}`, tone: "bg-sky-500/10 text-sky-600 dark:text-sky-400" });
  if (overdue > 0) chips.push({ icon: Clock, label: `${overdue} overdue revision`, tone: "bg-orange-500/10 text-orange-600 dark:text-orange-400" });
  else if (dueToday > 0) chips.push({ icon: Clock, label: `${dueToday} revision due today`, tone: "bg-orange-500/10 text-orange-600 dark:text-orange-400" });

  if (!chips.length && !topRec) return null;

  return (
    <div className="rounded-xl border border-border/60 bg-gradient-to-br from-primary/5 via-background to-background p-3 space-y-2">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Sparkles className="size-3.5 text-primary" /> Raman knows
      </div>
      <div className="flex flex-wrap gap-1.5">
        {chips.map((c, i) => {
          const Icon = c.icon;
          return (
            <span key={i} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${c.tone}`}>
              <Icon className="size-3" /> {c.label}
            </span>
          );
        })}
      </div>
      {topRec && !compact && (
        <p className="text-xs text-muted-foreground leading-relaxed pt-1 border-t border-border/40">
          <span className="font-medium text-foreground">Suggested next: </span>
          {topRec.title ?? topRec.reason ?? ""}
        </p>
      )}
    </div>
  );
}
