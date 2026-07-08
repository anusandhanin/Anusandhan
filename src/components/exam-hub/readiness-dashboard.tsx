// Exam Readiness Dashboard — reads Student Intelligence + syllabus and
// visualizes preparation state. No new analytics — pure projection.

import { Link } from "@tanstack/react-router";
import {
  ArrowRight, Award, BookOpenCheck, Flame, Gauge, ListChecks, Target,
  TrendingUp, RefreshCw, Sparkles, AlertTriangle, Trophy,
} from "lucide-react";
import { useStudentIntelligence } from "@/lib/student-intelligence";
import { summarizeSyllabus } from "@/lib/syllabus-progress";
import { cn } from "@/lib/utils";

export function ExamReadinessDashboard({ syllabus }: { syllabus: string[] }) {
  const { data: si, isLoading } = useStudentIntelligence();
  const summary = summarizeSyllabus(syllabus, si);

  const readiness = Math.round(si?.performance?.exam_readiness ?? 0);
  const mastery = si?.performance?.mastery;
  const streak = si?.performance?.streak;
  const study = si?.performance?.study_time;
  const weak = si?.mastery?.weak ?? [];
  const strong = si?.mastery?.strong ?? [];
  const rev = si?.revision;
  const revDue = (rev?.overdue.length ?? 0) + (rev?.due_today.length ?? 0);
  const topRec = si?.recommendations?.[0] ?? null;

  return (
    <div className="space-y-4">
      {/* Readiness hero */}
      <section className="rounded-3xl border border-border/70 bg-gradient-to-br from-emerald-50 via-card to-blue-50/60 dark:from-emerald-950/30 dark:via-card dark:to-blue-950/30 p-6">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
          <Gauge className="size-3.5" /> Overall Readiness
        </div>
        <div className="mt-2 flex items-end justify-between gap-4 flex-wrap">
          <div>
            <div className="font-heading text-5xl font-extrabold tabular-nums leading-none">
              {isLoading ? "—" : `${readiness}%`}
            </div>
            <div className="mt-1 text-sm text-muted-foreground">
              {readinessNarrative(readiness)}
            </div>
          </div>
          <div className="grow max-w-md min-w-[220px]">
            <div className="h-3 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 via-blue-500 to-indigo-500 transition-all"
                style={{ width: `${readiness}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
              <span>Foundation</span><span>Confident</span><span>Exam ready</span>
            </div>
          </div>
        </div>
      </section>

      {/* Next best action */}
      {topRec && (
        <NextBestActionCard rec={topRec} />
      )}

      {/* Metric grid */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        <Metric icon={ListChecks}    label="Syllabus complete" value={`${summary.completionPct}%`} tone="text-emerald-600" />
        <Metric icon={Trophy}        label="Mastered topics"    value={mastery?.mastered ?? 0}     tone="text-emerald-600" />
        <Metric icon={BookOpenCheck} label="In progress"        value={mastery?.progressing ?? 0} tone="text-blue-600" />
        <Metric icon={Target}        label="Weak areas"         value={mastery?.weak ?? 0}        tone="text-rose-600" />
        <Metric icon={RefreshCw}     label="Revision due"       value={revDue}                    tone="text-orange-600" />
        <Metric icon={Flame}         label="Streak"             value={`${streak?.current ?? 0}d`} sub={`Best ${streak?.longest ?? 0}`} tone="text-amber-600" />
        <Metric icon={TrendingUp}    label="Studied (7d)"       value={humanMinutes(study?.week_minutes ?? 0)} tone="text-indigo-600" />
        <Metric icon={Award}         label="Not started"        value={summary.notStarted}        tone="text-muted-foreground" />
      </section>

      {/* Weak / Strong */}
      <section className="grid md:grid-cols-2 gap-3">
        <TopicList
          icon={AlertTriangle}
          title="Focus areas"
          tone="text-rose-600"
          rows={weak.slice(0, 5).map((t) => ({ id: t.concept_id, title: t.title, mastery: t.mastery, chapter: t.chapter }))}
          emptyCopy="No weak topics detected yet — keep practicing."
        />
        <TopicList
          icon={Trophy}
          title="Strong areas"
          tone="text-emerald-600"
          rows={strong.slice(0, 5).map((t) => ({ id: t.concept_id, title: t.title, mastery: t.mastery, chapter: t.chapter }))}
          emptyCopy="Build a base first — strengths will show here as you practice."
        />
      </section>
    </div>
  );
}

function NextBestActionCard({ rec }: { rec: NonNullable<ReturnType<typeof useStudentIntelligence>["data"]>["recommendations"][number] }) {
  return (
    <Link
      to={rec.cta.to as any}
      className="group block rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/5 via-card to-violet-50/60 dark:from-primary/10 dark:via-card dark:to-violet-950/30 p-5 hover:border-primary/60 transition"
    >
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-primary">
        <Sparkles className="size-3.5" /> Next best action
      </div>
      <div className="mt-2 flex items-center justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <div className="font-heading text-lg sm:text-xl font-semibold text-foreground">{rec.title}</div>
          <div className="mt-1 text-sm text-muted-foreground line-clamp-2">{rec.reason}</div>
          <div className="mt-2 text-xs text-muted-foreground">
            ~{rec.estimated_minutes} min · {rec.benefit}
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 h-11 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold shrink-0 group-hover:brightness-110 transition">
          {rec.cta.label} <ArrowRight className="size-4" />
        </span>
      </div>
    </Link>
  );
}

function Metric({ icon: Icon, label, value, sub, tone }: { icon: any; label: string; value: any; sub?: string; tone?: string }) {
  return (
    <div className="rounded-2xl bg-card border border-border/70 p-4">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
        <Icon className={cn("size-3.5", tone)} /> {label}
      </div>
      <div className="mt-2 text-2xl font-bold tabular-nums leading-none">{value}</div>
      {sub && <div className="mt-1 text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

function TopicList({
  icon: Icon, title, tone, rows, emptyCopy,
}: {
  icon: any; title: string; tone: string; emptyCopy: string;
  rows: { id: string; title: string; mastery: number | null; chapter: string | null }[];
}) {
  return (
    <div className="rounded-2xl bg-card border border-border/70 p-4">
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
        <Icon className={cn("size-3.5", tone)} /> {title}
      </div>
      {rows.length === 0 ? (
        <div className="mt-3 text-sm text-muted-foreground">{emptyCopy}</div>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">
                {r.title}
                {r.chapter && <span className="text-muted-foreground"> · {r.chapter}</span>}
              </span>
              {r.mastery != null && (
                <span className="tabular-nums text-xs text-muted-foreground shrink-0">
                  {Math.round(r.mastery * 100)}%
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function readinessNarrative(pct: number): string {
  if (pct >= 80) return "Exam ready. Hold the line with revision and full mocks.";
  if (pct >= 60) return "Confident. Fill weak spots and start timed mocks.";
  if (pct >= 40) return "Building depth. Practice + PYQs will move the needle fastest.";
  if (pct >= 20) return "Foundation forming. Prioritize Learn + Understand stages.";
  return "Just starting — pick a chapter in Classroom to begin.";
}

function humanMinutes(m: number): string {
  if (m < 60) return `${Math.round(m)}m`;
  const h = Math.floor(m / 60);
  const min = Math.round(m - h * 60);
  return min ? `${h}h ${min}m` : `${h}h`;
}
