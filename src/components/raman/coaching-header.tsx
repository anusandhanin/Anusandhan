// Mentor coaching header — turns the Mentor page from a metrics dashboard
// into a narrative advisor. Reads the same StudentIntelligence snapshot
// every other Raman surface uses, then surfaces coaching in natural
// language with one-click actions into Classroom / Tutor / Revision.
import { useRamanContext } from "@/lib/raman-context";
import { useStudentIntelligence } from "@/lib/student-intelligence";
import {
  Compass, Target, Sparkles, TrendingDown, Trophy, Clock,
  ArrowRight, Flame,
} from "lucide-react";

function readinessBand(r: number): { label: string; tone: string } {
  if (r >= 75) return { label: "on track", tone: "text-emerald-600 dark:text-emerald-400" };
  if (r >= 50) return { label: "building steadily", tone: "text-amber-600 dark:text-amber-400" };
  if (r > 0) return { label: "needs focus", tone: "text-rose-600 dark:text-rose-400" };
  return { label: "just starting", tone: "text-muted-foreground" };
}

function buildNarrative(si: ReturnType<typeof useStudentIntelligence>["data"]): string {
  if (!si) return "Your mentor is warming up — start a session to receive personalized guidance.";
  const p = si.performance;
  const readiness = Math.round(p?.exam_readiness ?? 0);
  const acc = Math.round(p?.overall_accuracy ?? 0);
  const streak = p?.streak?.current ?? 0;
  const weak = si.mastery?.weak?.[0];
  const strong = si.mastery?.strong?.[0];
  const overdue = si.revision?.overdue?.length ?? 0;

  const parts: string[] = [];
  if (strong) parts.push(`You've built strong control over ${strong.title ?? strong.subject ?? "your core topics"}`);
  if (weak) parts.push(`${weak.title ?? weak.subject ?? "one topic"} still needs focused practice`);
  else if (acc) parts.push(`overall accuracy is holding around ${acc}%`);
  let sentence = parts.join(", but ") + ".";
  if (overdue > 0) sentence += ` ${overdue} revision${overdue > 1 ? "s are" : " is"} overdue — clearing them today will lift readiness fast.`;
  else if (streak >= 3) sentence += ` A ${streak}-day streak is compounding — keep the rhythm.`;
  if (!parts.length) sentence = `Readiness is at ${readiness}%. A single Practice session today will move the needle.`;
  return sentence;
}

export function MentorCoachingHeader() {
  const { exam } = useRamanContext();
  const si = useStudentIntelligence().data ?? null;
  const readiness = Math.round(si?.performance?.exam_readiness ?? 0);
  const band = readinessBand(readiness);
  const streak = si?.performance?.streak?.current ?? 0;
  const topRec = si?.recommendations?.[0];
  const narrative = buildNarrative(si);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-background to-background p-5 md:p-6 shadow-sm">
      <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
      <div className="relative space-y-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-primary/15 p-2">
              <Compass className="size-5 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl md:text-2xl font-semibold tracking-tight">Your Mentor</h1>
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">Premium</span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {exam ? `${exam.short_name ?? exam.name} · coaching for the long game` : "Coaching for the long game"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <Target className="size-4 text-primary" />
              <span className="font-semibold">{readiness}%</span>
              <span className={band.tone}>· {band.label}</span>
            </div>
            {streak > 0 && (
              <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <Flame className="size-4" /> {streak}d
              </div>
            )}
          </div>
        </div>

        <p className="text-sm md:text-[15px] leading-relaxed text-foreground/90 max-w-3xl">
          {narrative}
        </p>

        {topRec && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-border/60 bg-background/60 backdrop-blur p-3">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <Sparkles className="size-4 text-primary mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-medium truncate">{topRec.title}</div>
                <div className="text-xs text-muted-foreground line-clamp-2">{topRec.reason}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
              <Clock className="size-3" /> {topRec.estimated_minutes} min
              <a
                href={topRec.cta.to}
                className="inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-3 py-1 text-xs font-medium hover:bg-primary/90 transition"
              >
                {topRec.cta.label} <ArrowRight className="size-3" />
              </a>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {si?.mastery?.weak?.slice(0, 3).map((w) => (
            <span key={w.concept_id} className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 px-2 py-0.5 text-[11px]">
              <TrendingDown className="size-3" /> {w.title ?? w.subject}
            </span>
          ))}
          {si?.mastery?.strong?.slice(0, 2).map((s) => (
            <span key={s.concept_id} className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 text-[11px]">
              <Trophy className="size-3" /> {s.title ?? s.subject}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
